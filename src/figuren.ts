// Die Wanderfigur, die Fährfrau, die Fähre, der Holzsammler und der Wolkenzähler.
// Die Figuren haben ein Gesicht, Arme und Beine. Hände und Füsse bekommen ein Ziel, Ellbogen und Knie
// finden ihren Platz selbst. So lassen sich Stehen, Gehen und Sitzen weich ineinander überführen.
// Beide Figuren tragen immer Farbe, auch wenn das Tal um sie herum noch schläft.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { wachMaterial } from './material';
import { faerbe, verlauf, verbinde, drehkoerper, glatt, misch, klemme } from './geo';

type Farbe = THREE.ColorRepresentation;

const UNTEN = new THREE.Vector3(0, -1, 0), OBEN = new THREE.Vector3(0, 1, 0), VORN = new THREE.Vector3(0, 0, 1);
const HAUT = '#f1d1b1';

const schatten = (o: THREE.Object3D): void =>
  o.traverse((k) => {
    if ((k as THREE.Mesh).isMesh) k.castShadow = true;
  });

/** Verschweisst Nähte, damit die Fläche überall weich schattiert wird. */
function glaette(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  const g = mergeVertices(geo, 1e-4);
  g.computeVertexNormals();
  return g;
}

const kugel = (r: number, farbe: Farbe, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry =>
  faerbe(new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz), farbe);

/** Kugelschale, die vorne offen ist: Haar, das den Hinterkopf bedeckt. */
function schale(radius: number, offen: number, tief: number): THREE.BufferGeometry {
  return new THREE.SphereGeometry(radius, 18, 12, Math.PI / 2 + offen, Math.PI * 2 - offen * 2, 0, Math.PI * tief);
}

/** Saum, der nicht kreisrund ist, sondern in weichen Falten fällt. Der Körper beginnt unten bei y = 0. */
function falten(geo: THREE.BufferGeometry, bis: number, tiefe: number, anzahl: number): THREE.BufferGeometry {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y > bis) continue;
    const w = Math.atan2(p.getX(i), p.getZ(i));
    const f = 1 + tiefe * Math.sin(w * anzahl) * (1 - y / bis);
    p.setX(i, p.getX(i) * f);
    p.setZ(i, p.getZ(i) * f);
  }
  weicheNormalen(geo);
  return geo;
}

/** Rechnet die Normalen eines Drehkörpers neu und glättet seine Naht: Anfang und Ende teilen sich dieselbe Richtung. */
function weicheNormalen(geo: THREE.BufferGeometry): void {
  geo.computeVertexNormals();
  const par = (geo as THREE.LatheGeometry).parameters;
  const n = geo.attributes.normal, m = par.points.length, ende = par.segments * m;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let j = 0; j < m; j++) {
    a.fromBufferAttribute(n, j).add(b.fromBufferAttribute(n, ende + j)).normalize();
    n.setXYZ(j, a.x, a.y, a.z);
    n.setXYZ(ende + j, a.x, a.y, a.z);
  }
  n.needsUpdate = true;
}

/**
 * Lässt einen Rock beim Hinsetzen fallen: im Schneidersitz breitet er sich über Knie und Füsse aus,
 * auf der Bank legt er sich nach vorn über die Oberschenkel. Oben an der Taille bleibt er, wo er ist.
 */
function rockFall(geo: THREE.BufferGeometry, unten: number, hoehe: number): (kreuz: number, bank: number) => void {
  const p = geo.attributes.position as THREE.BufferAttribute, feld = p.array as Float32Array;
  const stand = Float32Array.from(feld), amBoden = new Float32Array(stand.length), aufBank = new Float32Array(stand.length);
  for (let i = 0; i < p.count; i++) {
    const x = stand[i * 3], y = stand[i * 3 + 1], z = stand[i * 3 + 2];
    const t = klemme((y - unten) / hoehe, 0, 1), u = Math.pow(1 - t, 1.15), w = Math.atan2(x, z);
    const fb = 1 + u * (0.2 + 0.22 * Math.cos(w) + 0.16 * Math.abs(Math.sin(w)));
    amBoden.set([x * fb, y - (1 - t) * 0.03 - 4 * t * (1 - t) * 0.05, z * fb + u * 0.03], i * 3);
    const vorn = Math.max(0, Math.cos(w));
    aufBank.set([x * (1 + u * 0.1), y - 4 * t * (1 - t) * 0.02 + u * vorn * 0.03, z * (1 + u * (0.1 + 0.34 * vorn))], i * 3);
  }
  let k0 = 0, b0 = 0;
  return (kreuz, bank) => {
    if (Math.abs(kreuz - k0) < 0.002 && Math.abs(bank - b0) < 0.002) return;
    k0 = kreuz;
    b0 = bank;
    for (let j = 0; j < feld.length; j++) feld[j] = stand[j] + kreuz * (amBoden[j] - stand[j]) + bank * (aufBank[j] - stand[j]);
    p.needsUpdate = true;
    weicheNormalen(geo);
  };
}

/** Stück eines Arms oder Beins: hängt vom Ursprung nach unten und hat runde Enden. */
function abschnitt(r0: number, r1: number, lang: number, oben: Farbe, unten: Farbe): THREE.BufferGeometry {
  return verlauf(
    verbinde([
      new THREE.CylinderGeometry(r0, r1, lang, 12, 1, true).translate(0, -lang / 2, 0),
      new THREE.SphereGeometry(r0, 12, 8),
      new THREE.SphereGeometry(r1, 12, 8).translate(0, -lang, 0),
    ]),
    unten, oben,
  );
}

/** Arm oder Bein aus zwei Stücken. Das Gelenk findet seinen Platz selbst. */
class Glied {
  readonly oben: THREE.Mesh;
  readonly unten: THREE.Mesh;
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private gelenk = new THREE.Vector3();

  constructor(eltern: THREE.Object3D, private l1: number, private l2: number, geo1: THREE.BufferGeometry, geo2: THREE.BufferGeometry, mat: THREE.Material) {
    this.oben = new THREE.Mesh(geo1, mat);
    this.unten = new THREE.Mesh(geo2, mat);
    eltern.add(this.oben, this.unten);
  }

  /** wurzel = Schulter oder Hüfte, ziel = Hand oder Fuss, pol = wohin Ellbogen oder Knie zeigen sollen */
  setze(wurzel: THREE.Vector3, ziel: THREE.Vector3, pol: THREE.Vector3): void {
    const { a, b, gelenk, l1, l2 } = this;
    a.subVectors(ziel, wurzel);
    const d = klemme(a.length(), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.002);
    a.normalize();
    const entlang = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const quer = Math.sqrt(Math.max(0, l1 * l1 - entlang * entlang));
    b.copy(pol).addScaledVector(a, -pol.dot(a));
    if (b.lengthSq() < 1e-8) b.set(0, 0, 1);
    b.normalize();
    gelenk.copy(wurzel).addScaledVector(a, entlang).addScaledVector(b, quer);
    this.oben.position.copy(wurzel);
    this.oben.quaternion.setFromUnitVectors(UNTEN, b.subVectors(gelenk, wurzel).normalize());
    this.unten.position.copy(gelenk);
    this.unten.quaternion.setFromUnitVectors(UNTEN, b.subVectors(ziel, gelenk).normalize());
  }

  /** Wo das Glied endet. ueber verlängert es ein Stück, für die Hand, die aus dem Ärmel schaut. */
  ende(aus: THREE.Vector3, ueber = 0): THREE.Vector3 {
    return aus.copy(UNTEN).applyQuaternion(this.unten.quaternion).multiplyScalar(this.l2 + ueber).add(this.unten.position);
  }
}

/** Setzt ein kleines Teil auf die Oberfläche eines Kopfes: seite und hoehe sind Winkel, von vorn aus gemessen. */
function aufKopf(geo: THREE.BufferGeometry, R: number, seite: number, hoehe: number): THREE.BufferGeometry {
  const ort = new THREE.Vector3(Math.sin(seite) * Math.cos(hoehe), Math.sin(hoehe), Math.cos(seite) * Math.cos(hoehe));
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(VORN, ort));
  return geo.translate(ort.x * R, ort.y * R, ort.z * R);
}

interface GesichtOpt {
  haut: Farbe;
  /** Grösse der Augen im Verhältnis zum Kopf */
  auge: number;
  /** Winkel der Augen zur Seite und nach oben */
  weit: number;
  hoch: number;
  wange: Farbe;
}

/** Kopf mit Wangen, Nase und Mund als ein Körper, dazu zwei Augen, die sich schliessen können. */
function baueKopf(R: number, mat: THREE.Material, o: GesichtOpt): { kopf: THREE.BufferGeometry; augen: THREE.Mesh[] } {
  const kopf = verbinde([
    faerbe(new THREE.SphereGeometry(R, 24, 18).scale(1, 0.97, 0.98), o.haut),
    aufKopf(kugel(R * 0.17, o.wange, 1, 0.7, 0.2), R * 0.975, 0.7, -0.27),
    aufKopf(kugel(R * 0.17, o.wange, 1, 0.7, 0.2), R * 0.975, -0.7, -0.27),
    aufKopf(kugel(R * 0.085, new THREE.Color(o.haut).multiplyScalar(0.93), 1, 0.9, 0.9), R * 0.99, 0, -0.16),
    aufKopf(faerbe(new THREE.TorusGeometry(R * 0.13, R * 0.027, 5, 10, Math.PI * 0.62).rotateZ(Math.PI * 1.19), '#a4544e'), R * 0.975, 0, -0.4),
  ]);
  const r = R * o.auge;
  const augenGeo = verbinde([
    faerbe(new THREE.SphereGeometry(r, 12, 10).scale(0.84, 1.2, 0.4), '#28242e'),
    faerbe(new THREE.SphereGeometry(r * 0.28, 8, 6).translate(-r * 0.24, r * 0.52, r * 0.34), '#ffffff'),
  ]);
  const augen = [-1, 1].map((s) => {
    const a = new THREE.Mesh(augenGeo, mat);
    const ort = new THREE.Vector3(Math.sin(s * o.weit) * Math.cos(o.hoch), Math.sin(o.hoch), Math.cos(s * o.weit) * Math.cos(o.hoch));
    a.quaternion.setFromUnitVectors(VORN, ort);
    a.position.copy(ort).multiplyScalar(R * 0.975);
    return a;
  });
  return { kopf, augen };
}

/** Kapuze: eine Schale mit runder Öffnung nach vorn, hellem Rand und einem weichen Zipfel nach hinten. */
function kapuze(r: number): THREE.BufferGeometry {
  const offen = 0.86, neig = 0.16;
  const roh = new THREE.SphereGeometry(r, 28, 16, 0, Math.PI * 2, offen, Math.PI - offen).rotateX(Math.PI / 2 + neig);
  const g = glaette(roh);
  const p = g.attributes.position, v = new THREE.Vector3(), d = new THREE.Vector3();
  const spitze = new THREE.Vector3(0, 0.42, -0.9).normalize();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const w = glatt(0.55, 1, d.copy(v).normalize().dot(spitze));
    v.addScaledVector(spitze, 0.115 * w * w);
    v.y -= 0.075 * w * w;
    // unten etwas weiter, damit die Kapuze auf den Schultern aufliegt
    const u = glatt(0, -r, v.y);
    v.x *= 1 + 0.12 * u;
    v.z *= 1 + 0.06 * u;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const rand = new THREE.TorusGeometry(r * Math.sin(offen) * 1.01, r * 0.085, 8, 32).translate(0, 0, r * Math.cos(offen)).rotateX(neig);
  return verbinde([faerbe(g, '#cfcfcf'), faerbe(rand, '#ffffff')]);
}

// ---------- Die Wanderfigur ----------

export interface Wanderfigur {
  gruppe: THREE.Group;
  /** Wo der Funke in der Welt gerade schwebt */
  funkeOrt: THREE.Vector3;
  /** weich = true lässt die Farbe langsam in den Stoff ziehen, statt sie sofort zu setzen */
  setzeRang(fertig: boolean, weich?: boolean): void;
  /** Die Laterne am Gürtel: 0 = keine, 1 = brennt, 2 = brennt hell */
  setzeLaterne(stufe: number): void;
  /** Ab der Windebene ist der Schal länger */
  setzeSchal(lang: boolean): void;
  /**
   * Wind an der Figur: kraft 0 bis etwa 1.5, (x, z) die Richtung, in die er bläst, im Raum der Figur (z = vorn).
   * ruhig 0 bis 1: Wer beim Meditieren gedrückt hält, sitzt ruhig, und der Stoff weht nur noch sanft.
   */
  setzeWind(kraft: number, x: number, z: number, ruhig: number): void;
  /** sitz: 0 = steht, 1 = sitzt. bank: 0 = im Schneidersitz am Boden, 1 = auf einer Bank mit den Füssen am Boden */
  takt(dt: number, zeit: number, geht: boolean, schritt: number, sitz: number, funke: number, bank?: number, schein?: number): void;
}

export function baueWanderfigur(schein: THREE.Texture): Wanderfigur {
  const gruppe = new THREE.Group();
  const leib = new THREE.Group();
  const rumpf = new THREE.Group();
  gruppe.add(leib);
  leib.add(rumpf);

  // Der Stoff nimmt die Farbe des Rangs an, alles andere behält seine eigene
  const stoff = wachMaterial({ vertexColors: true, immer: 1, farbe: '#9c9eab' });
  const stoffInnen = wachMaterial({ vertexColors: true, immer: 1, farbe: '#9c9eab', side: THREE.DoubleSide });
  const bunt = wachMaterial({ vertexColors: true, immer: 1 });

  // --- Rumpf (Masse vom Becken aus) ---
  const rockGeo = falten(drehkoerper([[0.325, 0], [0.332, 0.04], [0.3, 0.15], [0.246, 0.29]], 28), 0.26, 0.075, 7).translate(0, -0.09, 0);
  const rock = new THREE.Mesh(verlauf(rockGeo, '#9a9a9a', '#e4e4e4'), stoffInnen);
  const saumGeo = faerbe(falten(drehkoerper([[0.328, 0], [0.338, 0.022], [0.332, 0.05]], 28), 0.26, 0.075, 7).translate(0, -0.09, 0), '#f3ead6');
  rock.add(new THREE.Mesh(saumGeo, bunt));
  const rockFaellt = rockFall(rockGeo, -0.09, 0.29), saumFaellt = rockFall(saumGeo, -0.09, 0.29);

  const brust = new THREE.Mesh(
    verbinde([
      verlauf(drehkoerper([[0.246, 0.2], [0.262, 0.34], [0.24, 0.46], [0.17, 0.56], [0.1, 0.62], [0, 0.63]], 24), '#e4e4e4', '#ffffff'),
      // Schulterkragen
      verlauf(falten(drehkoerper([[0.295, 0], [0.322, 0.025], [0.3, 0.11], [0.205, 0.215], [0.115, 0.27]], 24), 0.12, 0.05, 8).translate(0, 0.37, 0), '#f0f0f0', '#ffffff'),
    ]),
    stoff,
  );

  const beiwerk = new THREE.Mesh(
    verbinde([
      // Becken, Gürtel mit Tasche
      kugel(0.2, '#454a5e', 1.05, 0.6, 0.85),
      faerbe(new THREE.TorusGeometry(0.25, 0.022, 6, 28).rotateX(Math.PI / 2).translate(0, 0.2, 0), '#7a5638'),
      faerbe(new THREE.BoxGeometry(0.1, 0.11, 0.07).translate(0.19, 0.14, 0.165), '#8a6442'),
      faerbe(new THREE.BoxGeometry(0.104, 0.035, 0.074).translate(0.19, 0.185, 0.167), '#6b4a32'),
      // Die gerollte Sitzmatte auf dem Rücken, mit zwei Riemen
      verlauf(new THREE.CylinderGeometry(0.08, 0.08, 0.46, 16).rotateZ(Math.PI / 2).translate(0, 0.22, -0.325), '#b89f66', '#dcc890'),
      faerbe(new THREE.CylinderGeometry(0.055, 0.055, 0.465, 12).rotateZ(Math.PI / 2).translate(0, 0.22, -0.325), '#8f7848'),
      faerbe(new THREE.TorusGeometry(0.083, 0.013, 6, 16).rotateY(Math.PI / 2).translate(-0.13, 0.22, -0.325), '#6b4a32'),
      faerbe(new THREE.TorusGeometry(0.083, 0.013, 6, 16).rotateY(Math.PI / 2).translate(0.13, 0.22, -0.325), '#6b4a32'),
      // Der Schal
      faerbe(new THREE.TorusGeometry(0.15, 0.052, 10, 24).rotateX(Math.PI / 2).scale(1, 1, 1.06).translate(0, 0.615, 0), '#e2a23a'),
      faerbe(new THREE.SphereGeometry(0.06, 10, 8).translate(-0.1, 0.6, 0.15), '#e9ad45'),
      verlauf(new THREE.BoxGeometry(0.1, 0.2, 0.03).rotateZ(0.12).rotateX(-0.18).translate(-0.115, 0.5, 0.2), '#c98a2b', '#e2a23a'),
    ]),
    bunt,
  );
  rumpf.add(rock, brust, beiwerk);

  // Das lange Ende des Schals weht hinter der Figur her. Das vierte Stück kommt auf der Windebene dazu.
  const schweif: THREE.Group[] = [];
  let halt: THREE.Object3D = rumpf;
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const breit = 0.11 - i * 0.012;
    g.add(new THREE.Mesh(verlauf(new THREE.BoxGeometry(breit, 0.19, 0.028).translate(0, -0.095, 0), i === 2 ? '#c4801f' : '#dd9b33', '#e6a840'), bunt));
    if (i === 3) g.add(new THREE.Mesh(faerbe(new THREE.BoxGeometry(breit * 1.05, 0.035, 0.032).translate(0, -0.19, 0), '#b8481f'), bunt));
    if (i === 0) g.position.set(0.1, 0.585, -0.2);
    else g.position.y = -0.18;
    halt.add(g);
    halt = g;
    schweif.push(g);
  }

  // --- Kopf ---
  const R = 0.205;
  const kopfG = new THREE.Group();
  kopfG.position.y = 0.825;
  rumpf.add(kopfG);
  const { kopf, augen } = baueKopf(R, bunt, { haut: HAUT, auge: 0.2, weit: 0.38, hoch: 0.02, wange: '#f3a596' });
  const haar = faerbe(new THREE.SphereGeometry(R * 1.035, 20, 8, 0, Math.PI * 2, 0, 1.02).rotateX(0.3), '#5b3d2c');
  kopfG.add(new THREE.Mesh(verbinde([kopf, haar]), bunt), ...augen);
  const haube = new THREE.Mesh(kapuze(0.262), stoffInnen);
  haube.position.set(0, 0.012, -0.022);
  haube.scale.set(1.02, 1.04, 1.05);
  kopfG.add(haube);

  // --- Arme und Beine ---
  const A1 = 0.22, A2 = 0.22, B1 = 0.21, B2 = 0.21;
  // Die Ärmel sind hell, damit man die Arme vor dem Umhang erkennt
  const arme = [0, 1].map(() => new Glied(rumpf, A1, A2, abschnitt(0.07, 0.062, A1, '#f1e8d4', '#e6dcc4'), abschnitt(0.06, 0.074, A2, '#e6dcc4', '#f6efdf'), bunt));
  const haende = [0, 1].map(() => new THREE.Mesh(kugel(0.057, HAUT, 0.9, 1.05, 0.85), bunt));
  rumpf.add(...haende);
  const beine = [0, 1].map(() => new Glied(leib, B1, B2, abschnitt(0.088, 0.072, B1, '#4b5066', '#454a5e'), abschnitt(0.07, 0.06, B2, '#454a5e', '#3b3f52'), bunt));
  const stiefelGeo = verbinde([
    verlauf(new THREE.SphereGeometry(1, 14, 10).scale(0.078, 0.062, 0.128).translate(0, -0.05, 0.04), '#5a3c2a', '#7c563c'),
    faerbe(new THREE.CylinderGeometry(0.07, 0.066, 0.085, 12).translate(0, 0.0, 0), '#7c563c'),
    faerbe(new THREE.TorusGeometry(0.069, 0.014, 6, 14).rotateX(Math.PI / 2).translate(0, 0.04, 0), '#a37a55'),
  ]);
  const stiefel = [0, 1].map(() => new THREE.Mesh(stiefelGeo, bunt));
  leib.add(...stiefel);

  schatten(leib);

  // Der Funke: ein kleines Licht, das neben der Figur schwebt und mit dem Rang wächst
  const licht = new THREE.Group();
  const kern = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.4, 1.1) }));
  const funke = new THREE.Sprite(new THREE.SpriteMaterial({ map: schein, color: '#ffc46a', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  licht.add(kern, funke);
  gruppe.add(licht);

  // Die Laterne: Ab dem Spiegelsee hängt sie am Gürtel. Ihr Ursprung ist der Haken, an dem sie schwingt.
  // Im Schneidersitz steht sie neben der Figur am Boden.
  const laterne = new THREE.Group();
  const eisen = '#3d3532';
  const stangen = [0, 1, 2, 3].map((k) => {
    const w = (k / 4) * Math.PI * 2 + Math.PI / 4;
    return faerbe(new THREE.CylinderGeometry(0.0055, 0.0055, 0.12, 4).translate(Math.cos(w) * 0.05, -0.132, Math.sin(w) * 0.05), eisen);
  });
  const gestell = new THREE.Mesh(
    verbinde([
      faerbe(new THREE.CylinderGeometry(0.058, 0.062, 0.02, 10).translate(0, -0.2, 0), eisen),
      verlauf(new THREE.ConeGeometry(0.066, 0.06, 10).translate(0, -0.042, 0), eisen, '#5a504a'),
      faerbe(new THREE.TorusGeometry(0.026, 0.006, 5, 12).translate(0, -0.002, 0), '#5a504a'),
      ...stangen,
    ]),
    bunt,
  );
  const glasMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.45, 0.65) });
  const glas = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.112, 10).translate(0, -0.132, 0), glasMat);
  const laternenSchein = new THREE.Sprite(new THREE.SpriteMaterial({ map: schein, color: '#ffb35c', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  laternenSchein.position.y = -0.13;
  laterne.add(gestell, glas, laternenSchein);
  laterne.visible = false;
  gestell.castShadow = true;
  gruppe.add(laterne);
  let laternenKraft = 0;

  schweif[3].visible = false;
  const funkeOrt = new THREE.Vector3();
  const stoffZiel = new THREE.Color('#9c9eab');
  // Wind an der Figur, geglättet
  let windK = 0, windX = 0, windZ = -1, ruhig = 0, windZiel = 0, ruhigZiel = 0;
  const wurzel = new THREE.Vector3(), ziel = new THREE.Vector3(), zielSitz = new THREE.Vector3(), pol = new THREE.Vector3(), polSitz = new THREE.Vector3();
  let gang = 0, lid = 0;

  return {
    gruppe,
    funkeOrt,
    setzeRang(fertig, weich = false) {
      stoffZiel.set(fertig ? '#c9553a' : '#9c9eab');
      if (!weich) {
        stoff.color.copy(stoffZiel);
        stoffInnen.color.copy(stoffZiel);
      }
    },
    setzeLaterne(stufe) {
      laterne.visible = stufe > 0;
      laternenKraft = stufe;
      glasMat.color.setRGB(1, 0.66, 0.3).multiplyScalar(stufe >= 2 ? 3.3 : 2.2);
    },
    setzeSchal(lang) {
      schweif[3].visible = lang;
    },
    setzeWind(kraft, x, z, r) {
      windZiel = kraft;
      const l = Math.hypot(x, z) || 1;
      windX = x / l;
      windZ = z / l;
      ruhigZiel = r;
    },
    takt(dt, zeit, geht, schritt, sitz, groesse, bank = 0, scheinKraft = 1) {
      funke.material.opacity = 0.85 * scheinKraft;
      stoff.color.lerp(stoffZiel, Math.min(1, dt * 0.9));
      stoffInnen.color.copy(stoff.color);
      gang += ((geht ? 1 : 0) - gang) * Math.min(1, dt * 8);
      const ph = schritt * 1.5;
      const si = glatt(0, 1, sitz), kreuz = si * (1 - bank), aufBank = si * bank;

      // Becken: beim Gehen wippt es leicht, beim Sitzen sinkt es auf den Boden oder die Bank
      const P = misch(0.525, misch(0.135, 0.37, bank), si) + Math.cos(ph * 2) * 0.026 * gang;
      rumpf.position.y = P;
      rumpf.rotation.set(0.15 * gang + 0.04 * aufBank, Math.sin(ph) * 0.1 * gang, Math.sin(ph) * 0.03 * gang);
      const atem = Math.sin(zeit * 1.5) * (0.01 + 0.012 * si);
      brust.scale.set(1 + atem, 1 + atem * 0.5, 1 + atem);
      rockFaellt(kreuz, aufBank);
      saumFaellt(kreuz, aufBank);

      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1, p = ph + i * Math.PI;
        const heb = Math.max(0, Math.sin(p)) * gang;
        // Bein: der Fuss läuft am Boden nach hinten und hebt sich auf dem Weg nach vorn
        wurzel.set(s * 0.1, P - 0.035, 0);
        ziel.set(s * 0.105, 0.095 + heb * 0.13, -Math.cos(p) * 0.23 * gang);
        pol.set(s * 0.12, 0.1, 1);
        zielSitz.set(s * misch(0.045, 0.1, bank), misch(0.08, 0.095, bank), misch(0.25, 0.2, bank));
        polSitz.set(s * misch(1, 0.12, bank), misch(0.32, 0.6, bank), misch(0.3, 1, bank));
        beine[i].setze(wurzel, ziel.lerp(zielSitz, si), pol.lerp(polSitz, si));
        beine[i].ende(stiefel[i].position);
        stiefel[i].rotation.set(heb * 0.55 - 0.25 * Math.max(0, -Math.sin(p + 0.9)) * gang, s * (0.08 + 1.05 * kreuz), 0);

        // Arm: schwingt gegengleich zum Bein, ruht beim Sitzen im Schoss
        wurzel.set(s * 0.215, 0.5, 0);
        ziel.set(s * misch(0.325, 0.3, gang), 0.085 + 0.05 * gang + 0.03 * Math.abs(Math.cos(p)) * gang, 0.03 + Math.cos(p) * 0.19 * gang);
        pol.set(s * 0.35, -0.1, -1);
        zielSitz.set(s * misch(0.05, 0.125, bank), misch(0.155, 0.135, bank), misch(0.2, 0.17, bank));
        polSitz.set(s, -0.25, -0.45);
        arme[i].setze(wurzel, ziel.lerp(zielSitz, si), pol.lerp(polSitz, si));
        arme[i].ende(haende[i].position, 0.068);
      }

      // Kopf: schaut sich im Stehen um, senkt sich beim Meditieren. Die Augen schliessen sich dann.
      kopfG.rotation.set(-0.1 * gang + 0.15 * kreuz, Math.sin(zeit * 0.31) * 0.24 * (1 - gang) * (1 - si), Math.sin(zeit * 0.23 + 1) * 0.04 * (1 - gang));
      const blinzeln = (zeit * 0.27 + 0.35) % 1 < 0.032;
      lid += ((kreuz > 0.45 || blinzeln ? 1 : 0) - lid) * Math.min(1, dt * (blinzeln ? 30 : 9));
      for (const a of augen) a.scale.y = misch(1, 0.09, lid);

      // Im Wind hebt sich der Schal und weht zur Seite, die Enden flattern. Wer ruhig sitzt, dem weht er nur sanft.
      windK += (windZiel - windK) * Math.min(1, dt * 4);
      ruhig += (ruhigZiel - ruhig) * Math.min(1, dt * 1.5);
      const wk = windK * (1 - 0.45 * ruhig), flatter = windK * (1 - 0.75 * ruhig);
      const gegen = Math.max(0, -windZ) + 0.35;
      const wehen = (0.22 + 0.95 * gang) * (1 - 0.55 * si) + wk * gegen * 0.85;
      schweif[0].rotation.x = Math.min(1.5, wehen) + Math.sin(zeit * 2.3) * 0.07 + Math.sin(zeit * 9.3) * 0.08 * flatter;
      schweif[1].rotation.x = -0.25 * gang + Math.sin(zeit * 2.9 - 0.8) * (0.1 + 0.1 * gang) + Math.sin(zeit * 11.2 - 0.8) * 0.22 * flatter + wk * 0.2;
      schweif[2].rotation.x = Math.sin(zeit * 3.4 - 1.6) * (0.14 + 0.14 * gang) + Math.sin(zeit * 13.1 - 1.6) * 0.3 * flatter;
      schweif[3].rotation.x = Math.sin(zeit * 3.9 - 2.4) * (0.16 + 0.14 * gang) + Math.sin(zeit * 14.7 - 2.4) * 0.34 * flatter;
      schweif[0].rotation.z = Math.sin(zeit * 1.7) * 0.1 + windX * wk * 0.9;
      schweif[2].rotation.z = Math.sin(zeit * 10.1) * 0.15 * flatter;
      // Der Umhang weht mit, im Sitzen kaum
      const stehend = 1 - si;
      rock.rotation.set(-windZ * wk * 0.07 * stehend + Math.sin(zeit * 8.3) * 0.018 * flatter * stehend, 0, windX * wk * 0.08 * stehend + Math.sin(zeit * 7.1 + 1) * 0.015 * flatter * stehend);
      haube.rotation.z = Math.sin(zeit * 9.7) * 0.025 * flatter;

      // Der Funke schwebt neben der Schulter. Im Schneidersitz ruht er über den Händen im Schoss.
      const ruhe = 1 - 0.75 * kreuz;
      licht.position.set(
        misch(0.47, 0.36 * bank, si) + Math.sin(zeit * 0.9) * 0.05 * ruhe,
        misch(1.14, misch(0.385, 0.98, bank), si) + Math.sin(zeit * 1.7) * 0.055 * ruhe,
        misch(0.22, misch(0.27, 0.3, bank), si) + Math.cos(zeit * 0.8) * 0.05 * ruhe,
      );
      funke.scale.setScalar(groesse);
      kern.scale.setScalar(0.7 + groesse * 0.22);

      // Die Laterne schwingt beim Gehen am Gürtel und flackert ein wenig
      if (laterne.visible) {
        const amBoden = kreuz;
        const schwing = (Math.sin(ph + 0.7) * 0.34 * gang + Math.sin(zeit * 1.3) * 0.04) * (1 - amBoden);
        laterne.position.set(misch(-0.37, -0.46, amBoden), misch(P + 0.17, 0.2, amBoden), misch(0.05, 0.3, amBoden));
        laterne.rotation.set(schwing, 0, Math.sin(ph) * 0.1 * gang * (1 - amBoden));
        const flackern = 0.9 + 0.1 * Math.sin(zeit * 9.1) * Math.sin(zeit * 5.3 + 1);
        laternenSchein.material.opacity = (laternenKraft >= 2 ? 0.75 : 0.5) * flackern * scheinKraft;
        laternenSchein.scale.setScalar(laternenKraft >= 2 ? 1.25 : 0.85);
      }
      gruppe.updateMatrixWorld();
      licht.getWorldPosition(funkeOrt);
    },
  };
}

// ---------- Die Fährfrau ----------

export interface Figur {
  gruppe: THREE.Group;
  takt(dt: number, zeit: number, geht: boolean, stakt: boolean): void;
}

export function baueFaehrfrau(): Figur {
  const gruppe = new THREE.Group();
  const leib = new THREE.Group();
  const rumpf = new THREE.Group();
  gruppe.add(leib);
  leib.add(rumpf);
  const P = 0.95;
  rumpf.position.y = P;

  const bunt = wachMaterial({ vertexColors: true, immer: 1 });
  const buntBeide = wachMaterial({ vertexColors: true, immer: 1, side: THREE.DoubleSide });
  const HAUT_F = '#e9c5a3', HAAR = '#30262a';

  // --- Mantel, Tuch und Schärpe (Masse vom Becken aus) ---
  const rock = new THREE.Mesh(
    verbinde([
      verlauf(falten(drehkoerper([[0.4, 0], [0.412, 0.05], [0.365, 0.4], [0.275, 0.8], [0.24, 0.91]], 28), 0.7, 0.06, 7).translate(0, -0.81, 0), '#1b4551', '#2f707e'),
      faerbe(falten(drehkoerper([[0.404, 0], [0.418, 0.035], [0.41, 0.08]], 28), 0.7, 0.06, 7).translate(0, -0.81, 0), '#dcb65c'),
    ]),
    buntBeide,
  );
  const brust = new THREE.Mesh(
    verbinde([
      verlauf(drehkoerper([[0.24, 0.1], [0.254, 0.24], [0.238, 0.37], [0.175, 0.47], [0.1, 0.545], [0, 0.555]], 24), '#2f707e', '#3f8b99'),
      verlauf(falten(drehkoerper([[0.345, 0], [0.378, 0.03], [0.345, 0.13], [0.235, 0.245], [0.125, 0.305]], 26), 0.14, 0.05, 9).translate(0, 0.25, 0), '#62a7b0', '#a5d6d3'),
      // Schärpe mit Knoten und zwei Enden
      faerbe(new THREE.TorusGeometry(0.244, 0.032, 8, 28).rotateX(Math.PI / 2).translate(0, 0.1, 0), '#d9a441'),
      faerbe(new THREE.SphereGeometry(0.05, 10, 8).translate(-0.13, 0.1, 0.215), '#e3b04d'),
      verlauf(new THREE.BoxGeometry(0.06, 0.3, 0.02).rotateZ(-0.1).translate(-0.165, -0.05, 0.245), '#c18d2f', '#d9a441'),
      verlauf(new THREE.BoxGeometry(0.06, 0.24, 0.02).rotateZ(0.08).translate(-0.105, -0.03, 0.262), '#c18d2f', '#d9a441'),
    ]),
    bunt,
  );
  rumpf.add(rock, brust);

  // Der lange Zopf mit rotem Band
  const zopf = new THREE.Group();
  zopf.position.set(0, 0.62, -0.19);
  const zopfTeile: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    zopfTeile.push(kugel(misch(0.06, 0.04, t), i === 5 ? '#b84a36' : HAAR, 1.1, 1, 0.9).translate((i % 2 ? 1 : -1) * 0.012, -0.03 - i * 0.082, -0.06 * Math.sin(t * 2.6)));
  }
  zopf.add(new THREE.Mesh(verbinde(zopfTeile), bunt));
  rumpf.add(zopf);

  // --- Kopf und Hut ---
  const R = 0.185;
  const kopfG = new THREE.Group();
  kopfG.position.y = 0.72;
  rumpf.add(kopfG);
  const { kopf, augen } = baueKopf(R, bunt, { haut: HAUT_F, auge: 0.18, weit: 0.37, hoch: 0.0, wange: '#eaa693' });
  kopfG.add(
    new THREE.Mesh(
      verbinde([
        kopf,
        faerbe(schale(R * 1.07, 1.02, 0.68).translate(0, 0.006, -0.012), HAAR),
        faerbe(new THREE.SphereGeometry(R * 1.05, 18, 6, 0, Math.PI * 2, 0, 0.92).rotateX(0.16), HAAR),
        kugel(0.05, HAAR, 0.5, 2.1, 0.75).translate(-0.168, -0.085, 0.075),
        kugel(0.05, HAAR, 0.5, 2.1, 0.75).translate(0.168, -0.085, 0.075),
        // feine Brauen
        aufKopf(faerbe(new THREE.BoxGeometry(0.042, 0.007, 0.008), HAAR).rotateZ(-0.1), R * 0.99, -0.38, 0.27),
        aufKopf(faerbe(new THREE.BoxGeometry(0.042, 0.007, 0.008), HAAR).rotateZ(0.1), R * 0.99, 0.38, 0.27),
      ]),
      bunt,
    ),
    ...augen,
  );
  // Spitzer Strohhut mit rotem Band, leicht in den Nacken geschoben, damit das Gesicht frei bleibt
  const hut = new THREE.Mesh(
    verbinde([
      verlauf(new THREE.ConeGeometry(0.47, 0.29, 28, 1, true).translate(0, 0.145, 0), '#c4a865', '#f0dfab'),
      faerbe(new THREE.TorusGeometry(0.47, 0.013, 5, 32).rotateX(Math.PI / 2), '#b39858'),
      faerbe(new THREE.CylinderGeometry(0.262, 0.318, 0.05, 24, 1, true).translate(0, 0.115, 0), '#b84a36'),
    ]),
    buntBeide,
  );
  hut.position.set(0, 0.125, -0.03);
  hut.rotation.x = -0.14;
  kopfG.add(hut);

  // --- Arme, Hände, Stiefel ---
  const A1 = 0.26, A2 = 0.26;
  const arme = [0, 1].map(() => new Glied(rumpf, A1, A2, abschnitt(0.07, 0.064, A1, '#3a8492', '#2f707e'), abschnitt(0.062, 0.098, A2, '#2f707e', '#3f8b99'), bunt));
  const haende = [0, 1].map(() => new THREE.Mesh(kugel(0.05, HAUT_F, 0.9, 1.1, 0.8), bunt));
  rumpf.add(...haende);
  const stiefelGeo = verlauf(new THREE.SphereGeometry(1, 14, 10).scale(0.08, 0.07, 0.14), '#2e2522', '#4a3b34');
  const stiefel = [0, 1].map(() => new THREE.Mesh(stiefelGeo, bunt));
  leib.add(...stiefel);

  // Die Stange zum Staken: Ihr Ursprung liegt dort, wo die rechte Hand sie hält
  const stange = new THREE.Mesh(verlauf(new THREE.CylinderGeometry(0.026, 0.034, 3.1, 8).translate(0, 0.3, 0), '#4f3d30', '#8a6a4c'), bunt);
  rumpf.add(stange);

  schatten(leib);

  const wurzel = new THREE.Vector3(), ziel = new THREE.Vector3(), pol = new THREE.Vector3();
  const griff = new THREE.Vector3(), richtung = new THREE.Vector3();
  let gang = 0, staken = 0, lid = 0;

  return {
    gruppe,
    takt(dt, zeit, geht, stakt) {
      gang += ((geht ? 1 : 0) - gang) * Math.min(1, dt * 6);
      staken += ((stakt ? 1 : 0) - staken) * Math.min(1, dt * 2);
      const ph = zeit * 7.5, zug = zeit * 1.1;
      rumpf.position.y = P + Math.abs(Math.sin(ph)) * 0.035 * gang;
      rumpf.rotation.set(0.05 * gang + Math.sin(zug) * 0.09 * staken, Math.sin(zug + 0.4) * 0.12 * staken, Math.sin(ph) * 0.03 * gang + Math.sin(zeit * 0.7) * 0.012);
      const atem = Math.sin(zeit * 1.3) * 0.008;
      brust.scale.set(1 + atem, 1 + atem * 0.5, 1 + atem);
      rock.rotation.x = Math.sin(ph) * 0.03 * gang;

      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1, p = ph + i * Math.PI;
        stiefel[i].position.set(s * 0.115, 0.06 + Math.max(0, Math.sin(p)) * 0.07 * gang, 0.05 - Math.cos(p) * 0.15 * gang);
      }

      // Die Stange: im Stehen neben ihr aufgesetzt, beim Staken aussen am Boot ins Wasser gestossen
      griff.set(misch(0.43, 0.66, staken), misch(0.27, 0.3 + Math.sin(zug + 2.2) * 0.17, staken) + 0.05 * gang, misch(0.13, Math.sin(zug + 0.9) * 0.2, staken));
      richtung.set(misch(-0.04, -0.33, staken), 1, misch(0.03, Math.sin(zug + 0.6) * 0.3, staken) + 0.1 * gang).normalize();
      stange.position.copy(griff);
      stange.quaternion.setFromUnitVectors(OBEN, richtung);

      // Rechte Hand an der Stange, linke ruht oder greift beim Staken weiter oben mit an
      wurzel.set(0.215, 0.43, 0);
      pol.set(0.45, -1, -0.5);
      arme[1].setze(wurzel, griff, pol);
      haende[1].position.copy(griff);
      wurzel.set(-0.215, 0.43, 0);
      ziel.set(-0.275, -0.26 + 0.02 * Math.sin(zeit * 1.3), 0.07 + Math.sin(ph) * 0.1 * gang);
      pol.copy(griff).addScaledVector(richtung, 0.42);
      ziel.lerp(pol, staken);
      pol.set(-0.6, -0.8, -0.5);
      arme[0].setze(wurzel, ziel, pol);
      arme[0].ende(haende[0].position, 0.045 * (1 - staken));

      kopfG.rotation.set(0.03 - 0.06 * staken, Math.sin(zeit * 0.27) * 0.16 * (1 - staken) * (1 - gang), Math.sin(zeit * 0.19) * 0.03);
      const blinzeln = (zeit * 0.23 + 0.7) % 1 < 0.03;
      lid += ((blinzeln ? 1 : 0) - lid) * Math.min(1, dt * 30);
      for (const a of augen) a.scale.y = misch(1, 0.09, lid);
      zopf.rotation.set(0.05 + 0.12 * gang + Math.sin(zeit * 1.3) * 0.03 - Math.sin(zug) * 0.08 * staken, 0, Math.sin(zeit * 1.1) * 0.04);
    },
  };
}

// ---------- Die Fähre ----------

export interface Boot {
  gruppe: THREE.Group;
  /** Papier der Buglaterne: leuchtet auf, wenn die Fähre erwacht */
  lampe: THREE.MeshLambertMaterial;
  schein: THREE.Sprite;
  /** Orte im Boot, vom Boot aus gemessen */
  lampenOrt: THREE.Vector3;
  platzVorn: THREE.Vector3;
  platzHinten: THREE.Vector3;
}

const BUG = -2.7, LAENGE = 5.3, BODEN = 0.1;

/** Querschnitt des Rumpfs an der Stelle t (0 = Bug, 1 = Heck). */
function spant(t: number): { z: number; breit: number; kiel: number; bord: number } {
  const e = Math.abs(2 * t - 1);
  return {
    z: BUG + t * LAENGE,
    breit: 0.96 * Math.pow(Math.max(0, 1 - Math.pow(e, 2.4)), 0.6) + 0.02,
    kiel: -0.15 + 0.38 * Math.pow(e, 3),
    bord: 0.42 + 0.36 * Math.pow(e, 2.4),
  };
}

function rumpf(): THREE.BufferGeometry {
  const N = 26, M = 10;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const unten = new THREE.Color('#6a4630'), oben = new THREE.Color('#b78858'), c = new THREE.Color();
  for (let i = 0; i <= N; i++) {
    const s = spant(i / N);
    for (let k = 0; k <= M; k++) {
      const a = (k / M) * 2 - 1, b = Math.abs(a);
      pos.push(Math.sign(a) * s.breit * Math.pow(b, 0.7), s.kiel + (s.bord - s.kiel) * Math.pow(b, 1.9), s.z);
      // Planken: abwechselnd etwas heller und dunkler
      const planke = 0.9 + 0.14 * (Math.floor(b * 4.99) % 2);
      c.copy(unten).lerp(oben, glatt(0.35, 1, b)).multiplyScalar(planke);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < M; k++) {
      const a = i * (M + 1) + k, b = a + 1, d = a + M + 1, e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Halbe Breite des Rumpfs auf einer bestimmten Höhe. */
function breiteAuf(t: number, y: number): number {
  const s = spant(t);
  if (s.kiel >= y) return 0;
  return s.breit * Math.pow(Math.pow((y - s.kiel) / (s.bord - s.kiel), 1 / 1.9), 0.7);
}

function bootsboden(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const hell = new THREE.Color('#9a7550'), dunkel = new THREE.Color('#7d5b3d');
  let n = 0;
  for (let i = 0; i <= 40; i++) {
    const t = 0.07 + (i / 40) * 0.86;
    const x = breiteAuf(t, BODEN);
    if (x <= 0) continue;
    const z = BUG + t * LAENGE;
    pos.push(-x, BODEN, z, x, BODEN, z);
    const c = i % 2 ? hell : dunkel;
    col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    if (n > 0) {
      const a = (n - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    n++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function baueBoot(schein: THREE.Texture): Boot {
  const gruppe = new THREE.Group();
  const holz = wachMaterial({ vertexColors: true, side: THREE.DoubleSide });

  const teile: THREE.BufferGeometry[] = [rumpf(), bootsboden()];
  // Dollbord: eine helle Leiste rund um den Rand
  for (const seite of [-1, 1]) {
    const linie: THREE.Vector3[] = [];
    for (let i = 0; i <= 26; i++) {
      const s = spant(i / 26);
      linie.push(new THREE.Vector3(seite * s.breit, s.bord, s.z));
    }
    teile.push(faerbe(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(linie), 48, 0.045, 6), '#d2a878'));
  }
  // Sitzbänke
  for (const t of [0.36, 0.63]) {
    const b = breiteAuf(t, 0.34) * 2;
    teile.push(faerbe(new THREE.BoxGeometry(b, 0.055, 0.34).translate(0, 0.34, BUG + t * LAENGE), '#c79c6c'));
  }
  // Bugpfosten mit Laternenarm
  teile.push(verlauf(new THREE.CylinderGeometry(0.032, 0.05, 1.35, 6).rotateX(-0.2).translate(0, 1.25, BUG + 0.22), '#3d332c', '#5a4a3e'));
  teile.push(faerbe(new THREE.BoxGeometry(0.035, 0.035, 0.34).translate(0, 1.9, BUG - 0.05), '#3d332c'));
  teile.push(faerbe(new THREE.ConeGeometry(0.17, 0.11, 4).rotateY(Math.PI / 4).translate(0, 1.82, BUG - 0.18), '#3d332c'));
  teile.push(faerbe(new THREE.BoxGeometry(0.19, 0.025, 0.19).translate(0, 1.5, BUG - 0.18), '#3d332c'));
  const schiff = new THREE.Mesh(verbinde(teile), holz);
  schiff.castShadow = true;
  schiff.receiveShadow = true;

  const lampenOrt = new THREE.Vector3(0, 1.64, BUG - 0.18);
  const lampe = wachMaterial({ farbe: '#ffd9a0' });
  const papier = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.25, 0.15), lampe);
  papier.position.copy(lampenOrt);
  const glanz = new THREE.Sprite(new THREE.SpriteMaterial({ map: schein, color: '#ffb45a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  glanz.scale.setScalar(4.2);
  glanz.position.copy(lampenOrt);

  gruppe.add(schiff, papier, glanz);
  return {
    gruppe,
    lampe,
    schein: glanz,
    lampenOrt,
    platzVorn: new THREE.Vector3(0, BODEN, -0.85),
    platzHinten: new THREE.Vector3(0, BODEN, 1.5),
  };
}

// ---------- Der Holzsammler ----------
// Ein kräftiger, älterer Mann mit grauem Bart und moosgrüner Mütze. Auf dem Rücken trägt er ein Bündel Äste,
// das höher ist als er selbst. Mit jedem Gespräch wird das Bündel kleiner, und er richtet sich ein Stück auf.

export interface Sammler {
  gruppe: THREE.Group;
  /** Grösse des Bündels auf dem Rücken: 1 = voll, 0 = abgesetzt */
  buendel: number;
  /** Haltung: 0 = tief gebeugt, 1 = aufrecht */
  aufrecht: number;
  /** Übernimmt Bündel und Haltung sofort, ohne Übergang */
  springe(): void;
  takt(dt: number, zeit: number, geht: boolean, schritt: number): void;
}

export function baueHolzsammler(): Sammler {
  const gruppe = new THREE.Group();
  const leib = new THREE.Group();
  const rumpf = new THREE.Group();
  gruppe.add(leib);
  leib.add(rumpf);

  const bunt = wachMaterial({ vertexColors: true, immer: 1 });
  const buntBeide = wachMaterial({ vertexColors: true, immer: 1, side: THREE.DoubleSide });
  const HAUT_S = '#e0b48e', BART = '#cfcac2', JACKE = '#7a5a3c', JACKE_HELL = '#94704c', HOSE = '#4d4a3c';

  // --- Jacke, Gürtel aus Strick (Masse vom Becken aus) ---
  const jacke = new THREE.Mesh(
    verbinde([
      verlauf(falten(drehkoerper([[0.31, 0], [0.318, 0.04], [0.3, 0.2], [0.275, 0.3]], 26), 0.2, 0.05, 6).translate(0, -0.16, 0), '#5e452f', JACKE),
      verlauf(drehkoerper([[0.282, 0.1], [0.3, 0.25], [0.285, 0.4], [0.215, 0.52], [0.12, 0.585], [0, 0.6]], 24), JACKE, JACKE_HELL),
      // Kragen aus grobem Stoff
      verlauf(new THREE.TorusGeometry(0.135, 0.052, 8, 22).rotateX(Math.PI / 2).translate(0, 0.575, 0), '#8a6a49', '#a9875f'),
      // Gürtel aus Strick, mit Knoten
      faerbe(new THREE.TorusGeometry(0.29, 0.024, 6, 28).rotateX(Math.PI / 2).translate(0, 0.1, 0), '#b39a6a'),
      faerbe(new THREE.SphereGeometry(0.045, 8, 6).translate(0.1, 0.09, 0.275), '#bda372'),
      faerbe(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 5).translate(0.12, 0.0, 0.282), '#b39a6a'),
      // Flicken auf der Brust
      faerbe(new THREE.BoxGeometry(0.09, 0.1, 0.02).translate(-0.12, 0.32, 0.272), '#6d7a4a'),
    ]),
    buntBeide,
  );
  rumpf.add(jacke);

  // --- Kopf mit Bart, Brauen und Strickmütze ---
  const R = 0.19;
  const kopfG = new THREE.Group();
  kopfG.position.y = 0.76;
  rumpf.add(kopfG);
  const { kopf, augen } = baueKopf(R, bunt, { haut: HAUT_S, auge: 0.15, weit: 0.36, hoch: 0.03, wange: '#e39b84' });
  const bart = verbinde([
    kugel(R * 0.82, BART, 1.12, 0.92, 0.7).translate(0, -R * 0.62, R * 0.5),
    kugel(R * 0.5, BART, 1, 1.25, 0.7).translate(0, -R * 1.05, R * 0.55),
    // Schnurrbart
    kugel(R * 0.2, '#dcd8d0', 1.6, 0.55, 0.7).translate(-R * 0.2, -R * 0.28, R * 0.9),
    kugel(R * 0.2, '#dcd8d0', 1.6, 0.55, 0.7).translate(R * 0.2, -R * 0.28, R * 0.9),
  ]);
  kopfG.add(
    new THREE.Mesh(
      verbinde([
        kopf,
        bart,
        // graues Haar an den Seiten, unter der Mütze
        faerbe(schale(R * 1.05, 1.15, 0.62).translate(0, -0.01, -0.015), '#b8b2a8'),
        // buschige Brauen
        aufKopf(kugel(0.032, '#d8d3ca', 1.5, 0.55, 0.6), R * 0.97, -0.36, 0.3),
        aufKopf(kugel(0.032, '#d8d3ca', 1.5, 0.55, 0.6), R * 0.97, 0.36, 0.3),
        // Mütze: gestrickt, mit breitem Umschlag und kleinem Zipfel
        verlauf(new THREE.SphereGeometry(R * 1.1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 1.08, 1).translate(0, R * 0.22, -0.01), '#4f6b33', '#678a43'),
        faerbe(new THREE.TorusGeometry(R * 1.06, 0.032, 8, 26).rotateX(Math.PI / 2).translate(0, R * 0.28, -0.01), '#5c7a3c'),
        kugel(0.045, '#7a9a4f').translate(0, R * 1.42, -0.03),
      ]),
      bunt,
    ),
    ...augen,
  );

  // --- Das Bündel: Äste, zweimal mit Strick gebunden, auf einem Tragegestell ---
  const buendelG = new THREE.Group();
  buendelG.position.set(0, 0.08, -0.32);
  rumpf.add(buendelG);
  const aeste: THREE.BufferGeometry[] = [];
  const zz = (i: number, k: number) => {
    const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  for (let i = 0; i < 26; i++) {
    const w = zz(i, 1) * Math.PI * 2, d = Math.sqrt(zz(i, 2)) * 0.2;
    const lang = 1.5 + zz(i, 3) * 0.75, dick = 0.022 + zz(i, 4) * 0.02;
    const ast = new THREE.CylinderGeometry(dick * 0.7, dick, lang, 5).translate(0, lang / 2 - 0.15, 0);
    // Die Äste fächern nach oben leicht auf
    ast.rotateZ((Math.cos(w) * d) * 0.55).rotateX(-(Math.sin(w) * d) * 0.4 - 0.08);
    ast.translate(Math.cos(w) * d, 0, Math.sin(w) * d * 0.7);
    const hell = zz(i, 5);
    aeste.push(verlauf(ast, new THREE.Color('#5a4433').multiplyScalar(0.8 + hell * 0.4), new THREE.Color('#9a7c5a').multiplyScalar(0.85 + hell * 0.3)));
  }
  for (const y of [0.18, 0.95]) aeste.push(faerbe(new THREE.TorusGeometry(0.23, 0.026, 6, 20).rotateX(Math.PI / 2).scale(1, 1, 0.75).translate(0, y, 0), '#c2a874'));
  // Tragriemen über die Schultern
  for (const sx of [-0.13, 0.13]) aeste.push(faerbe(new THREE.TorusGeometry(0.2, 0.02, 5, 14, Math.PI).rotateY(Math.PI / 2).translate(sx, 0.42, 0.16), '#6b4a32'));
  const buendelMesh = new THREE.Mesh(verbinde(aeste), bunt);
  buendelG.add(buendelMesh);

  // --- Arme, Hände, Beine, Stiefel ---
  const A1 = 0.27, A2 = 0.26, B1 = 0.43, B2 = 0.42;
  const arme = [0, 1].map(() => new Glied(rumpf, A1, A2, abschnitt(0.078, 0.07, A1, JACKE_HELL, JACKE), abschnitt(0.068, 0.072, A2, JACKE, '#8a6847'), bunt));
  const haende = [0, 1].map(() => new THREE.Mesh(kugel(0.058, HAUT_S, 0.95, 1.1, 0.85), bunt));
  rumpf.add(...haende);
  const beine = [0, 1].map(() => new Glied(leib, B1, B2, abschnitt(0.1, 0.082, B1, HOSE, '#454234'), abschnitt(0.08, 0.07, B2, '#454234', '#3c392d'), bunt));
  const stiefelGeo = verbinde([
    verlauf(new THREE.SphereGeometry(1, 14, 10).scale(0.09, 0.07, 0.15).translate(0, -0.035, 0.045), '#3a2a1f', '#5a4130'),
    faerbe(new THREE.CylinderGeometry(0.08, 0.076, 0.1, 12), '#5a4130'),
  ]);
  const stiefel = [0, 1].map(() => new THREE.Mesh(stiefelGeo, bunt));
  leib.add(...stiefel);

  schatten(leib);

  const wurzel = new THREE.Vector3(), ziel = new THREE.Vector3(), pol = new THREE.Vector3();
  let gang = 0, lid = 0, gross = 1, gerade = 0;

  const sammler: Sammler = {
    gruppe,
    buendel: 1,
    aufrecht: 0,
    springe() {
      gross = sammler.buendel;
      gerade = sammler.aufrecht;
    },
    takt(dt, zeit, geht, schritt) {
      gang += ((geht ? 1 : 0) - gang) * Math.min(1, dt * 6);
      gross += (sammler.buendel - gross) * Math.min(1, dt * 1.5);
      gerade += (sammler.aufrecht - gerade) * Math.min(1, dt * 1.2);
      const ph = schritt * 1.25;
      const beuge = misch(0.5, 0.06, gerade);
      const P = misch(0.8, 0.9, gerade) + Math.cos(ph * 2) * 0.02 * gang;
      rumpf.position.set(0, P, -0.05 * (1 - gerade));
      rumpf.rotation.set(beuge + 0.05 * gang, Math.sin(ph) * 0.07 * gang, Math.sin(zeit * 0.6) * 0.015);
      const atem = Math.sin(zeit * 1.2) * 0.008;
      jacke.scale.set(1 + atem, 1, 1 + atem);
      const s = Math.max(0.001, glatt(0, 1, gross));
      buendelG.scale.set(misch(0.6, 1, s), s, misch(0.6, 1, s));
      buendelG.visible = gross > 0.02;

      for (let i = 0; i < 2; i++) {
        const sx = i ? 1 : -1, p = ph + i * Math.PI;
        const heb = Math.max(0, Math.sin(p)) * gang;
        // Die Knie bleiben beim Gebeugten leicht angewinkelt
        wurzel.set(sx * 0.12, P - 0.04, rumpf.position.z);
        ziel.set(sx * 0.13, 0.1 + heb * 0.12, 0.04 - Math.cos(p) * 0.22 * gang);
        pol.set(sx * 0.1, 0.1, 1);
        beine[i].setze(wurzel, ziel, pol);
        beine[i].ende(stiefel[i].position);
        stiefel[i].rotation.set(heb * 0.5, sx * 0.08, 0);

        // Arme: Mit Bündel greifen die Hände die Riemen vor der Brust, ohne Bündel hängen sie locker
        wurzel.set(sx * 0.27, 0.47, 0);
        const riemen = new THREE.Vector3(sx * 0.15, 0.38, 0.2);
        ziel.set(sx * 0.33, -0.05 + 0.04 * gang, 0.06 + Math.cos(p) * 0.16 * gang);
        ziel.lerp(riemen, glatt(0.05, 0.4, gross));
        pol.set(sx * 0.5, -0.4, -1);
        arme[i].setze(wurzel, ziel, pol);
        arme[i].ende(haende[i].position, 0.05);
      }

      // Der Kopf hebt sich gegen die Beugung, damit er nach vorn schaut
      kopfG.rotation.set(-beuge * 0.75 + 0.05, Math.sin(zeit * 0.29) * 0.18 * (1 - gang), Math.sin(zeit * 0.21) * 0.03);
      const blinzeln = (zeit * 0.21 + 0.15) % 1 < 0.03;
      lid += ((blinzeln ? 1 : 0) - lid) * Math.min(1, dt * 30);
      for (const a of augen) a.scale.y = misch(1, 0.09, lid);
    },
  };
  return sammler;
}

// ---------- Der Wolkenzähler ----------
// Ein langer, hagerer Mann im pflaumenfarbenen Mantel, mit runder Brille und zerzaustem grauem Haar.
// Links hält er ein dickes Buch, rechts einen Stift. Er schaut hinauf, schreibt, schaut wieder hinauf.
// Mit jedem Gespräch wird er ruhiger. Zum Schluss hat er das Buch nicht mehr bei sich und schaut nur noch.

export interface Zaehler {
  gruppe: THREE.Group;
  /** 0 = zählt hastig, 0.5 = ruhiger, 1 = schaut nur noch hinauf, ohne Buch */
  ruhe: number;
  /** Übernimmt die Ruhe sofort, ohne Übergang */
  springe(): void;
  takt(dt: number, zeit: number, geht: boolean, schritt: number): void;
}

/** Ein zugeklapptes Buch mit rotem Einband, flach liegend. Auch für das Buch, das er auf dem Stein zurücklässt. */
export function buchZu(): THREE.BufferGeometry {
  return verbinde([
    faerbe(new THREE.BoxGeometry(0.19, 0.075, 0.25), '#7c2f2b'),
    faerbe(new THREE.BoxGeometry(0.176, 0.06, 0.244).translate(0.012, 0, 0), '#efe5cc'),
    faerbe(new THREE.BoxGeometry(0.012, 0.08, 0.252).translate(-0.095, 0, 0), '#5e2220'),
    faerbe(new THREE.BoxGeometry(0.03, 0.077, 0.02).translate(0.03, 0, 0.12), '#d8b04a'),
  ]);
}

export function baueWolkenzaehler(): Zaehler {
  const gruppe = new THREE.Group();
  const leib = new THREE.Group();
  const rumpf = new THREE.Group();
  gruppe.add(leib);
  leib.add(rumpf);

  const bunt = wachMaterial({ vertexColors: true, immer: 1 });
  const buntBeide = wachMaterial({ vertexColors: true, immer: 1, side: THREE.DoubleSide });
  const HAUT_Z = '#efcaa8', MANTEL = '#5d4a78', MANTEL_DUNKEL = '#45375c', MANTEL_HELL = '#7b67a1', HOSE = '#3b3947', SCHAL = '#e0b54a', HAAR_Z = '#cfccd4';

  // --- Mantel (Masse vom Becken aus): lang und schmal, mit hochgeschlagenem Kragen und einem langen Schal ---
  const mantel = new THREE.Mesh(
    verbinde([
      verlauf(falten(drehkoerper([[0.255, 0], [0.262, 0.03], [0.24, 0.25], [0.215, 0.5], [0.205, 0.58]], 26), 0.45, 0.06, 6).translate(0, -0.56, 0), MANTEL_DUNKEL, MANTEL),
      verlauf(drehkoerper([[0.205, 0.0], [0.218, 0.14], [0.21, 0.27], [0.165, 0.37], [0.1, 0.42], [0, 0.43]], 24).translate(0, 0.02, 0), MANTEL, MANTEL_HELL),
      ...[0.06, 0.16, 0.26].map((y) => kugel(0.017, '#e3d6b0').translate(0, y, 0.214)),
      verlauf(new THREE.CylinderGeometry(0.112, 0.15, 0.13, 18, 1, true).translate(0, 0.43, 0), MANTEL, MANTEL_HELL),
      faerbe(new THREE.BoxGeometry(0.09, 0.075, 0.02).translate(-0.14, -0.13, 0.205), MANTEL_DUNKEL),
      faerbe(new THREE.BoxGeometry(0.09, 0.075, 0.02).translate(0.14, -0.13, 0.205), MANTEL_DUNKEL),
      faerbe(new THREE.TorusGeometry(0.108, 0.04, 8, 20).rotateX(Math.PI / 2).translate(0, 0.41, 0.012), SCHAL),
      verlauf(new THREE.BoxGeometry(0.072, 0.44, 0.024).rotateX(-0.09).rotateZ(0.05).translate(0.075, 0.2, 0.245), '#b98f2c', SCHAL),
      faerbe(new THREE.BoxGeometry(0.074, 0.03, 0.026).rotateX(-0.09).rotateZ(0.05).translate(0.064, 0.0, 0.265), '#c9483c'),
    ]),
    buntBeide,
  );
  rumpf.add(mantel);

  // --- Kopf: schmal, mit langer Nase, runder Brille und zerzaustem Haar ---
  const R = 0.165;
  const kopfG = new THREE.Group();
  kopfG.position.y = 0.6;
  rumpf.add(kopfG);
  const weit = 0.36, hoch = 0.05;
  const { kopf, augen } = baueKopf(R, bunt, { haut: HAUT_Z, auge: 0.15, weit, hoch, wange: '#eba796' });
  const brille: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const ort = new THREE.Vector3(Math.sin(sx * weit) * Math.cos(hoch), Math.sin(hoch), Math.cos(sx * weit) * Math.cos(hoch));
    brille.push(faerbe(new THREE.TorusGeometry(0.047, 0.0075, 6, 20).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(VORN, ort)).translate(ort.x * R * 1.08, ort.y * R * 1.08, ort.z * R * 1.08), '#2f2a2c'));
    // Bügel zum Ohr
    brille.push(faerbe(new THREE.BoxGeometry(0.006, 0.006, 0.15).translate(sx * R * 0.93, ort.y * R * 1.04, 0.02), '#2f2a2c'));
  }
  brille.push(faerbe(new THREE.BoxGeometry(0.05, 0.007, 0.007).translate(0, Math.sin(hoch) * R * 1.07 + 0.008, R * 1.07), '#2f2a2c'));
  const haar: THREE.BufferGeometry[] = [faerbe(schale(R * 1.05, 1.25, 0.62).translate(0, 0.0, -0.012), HAAR_Z)];
  // Büschel, die in alle Richtungen abstehen
  for (let k = 0; k < 11; k++) {
    const w = Math.PI + (k / 10 - 0.5) * 3.6, h = 0.55 + 0.35 * Math.sin(k * 2.3);
    const g = kugel(0.042, k % 3 ? HAAR_Z : '#e4e2e8', 0.55, 1.6, 0.55);
    g.rotateZ(Math.sin(k * 1.7) * 0.9).rotateX(-0.5 - 0.3 * Math.cos(k));
    haar.push(aufKopf(g, R * 1.02, w, h));
  }
  kopfG.add(
    new THREE.Mesh(
      verbinde([
        kopf,
        aufKopf(kugel(R * 0.105, '#e2b592', 0.75, 0.85, 1.8), R * 0.96, 0, -0.08),
        aufKopf(faerbe(new THREE.BoxGeometry(0.045, 0.008, 0.008), '#a9a5ae').rotateZ(-0.25), R * 1.0, -0.36, 0.32),
        aufKopf(faerbe(new THREE.BoxGeometry(0.045, 0.008, 0.008), '#a9a5ae').rotateZ(0.25), R * 1.0, 0.36, 0.32),
        ...haar,
        ...brille,
      ]),
      bunt,
    ),
    ...augen,
  );
  kopfG.scale.set(1, 1.07, 1);

  // --- Das offene Buch: zwei Hälften in flachem V, der Einband rot. Es liegt in der linken Hand. ---
  const buchG = new THREE.Group();
  const haelfte = (seite: number) =>
    verbinde([
      faerbe(new THREE.BoxGeometry(0.15, 0.012, 0.22).translate(seite * 0.077, -0.016, 0), '#7c2f2b'),
      verlauf(new THREE.BoxGeometry(0.142, 0.026, 0.21).translate(seite * 0.073, 0.003, 0), '#d9cfb6', '#f4ecd7'),
      // Zeilen auf der Seite
      ...[-0.06, -0.03, 0, 0.03, 0.06].map((z) => faerbe(new THREE.BoxGeometry(0.1, 0.002, 0.006).translate(seite * 0.075, 0.017, z), '#8c8494')),
    ]).rotateZ(-seite * 0.16);
  buchG.add(new THREE.Mesh(verbinde([haelfte(-1), haelfte(1)]), bunt));
  buchG.position.set(-0.02, 0.2, 0.32);
  buchG.rotation.set(-0.72, 0.12, 0.05);
  rumpf.add(buchG);
  // Der Stift
  const stift = new THREE.Mesh(
    verbinde([
      faerbe(new THREE.CylinderGeometry(0.007, 0.007, 0.12, 6).translate(0, 0.06, 0), '#e8c34a'),
      faerbe(new THREE.ConeGeometry(0.007, 0.022, 6).rotateX(Math.PI).translate(0, -0.011, 0), '#e7c9a0'),
    ]),
    bunt,
  );
  rumpf.add(stift);

  // --- Arme, Hände, lange Beine, Schuhe ---
  const A1 = 0.3, A2 = 0.29, B1 = 0.5, B2 = 0.49;
  const arme = [0, 1].map(() => new Glied(rumpf, A1, A2, abschnitt(0.064, 0.058, A1, MANTEL_HELL, MANTEL), abschnitt(0.056, 0.064, A2, MANTEL, MANTEL_HELL), bunt));
  const haende = [0, 1].map(() => new THREE.Mesh(kugel(0.05, HAUT_Z, 0.9, 1.15, 0.8), bunt));
  rumpf.add(...haende);
  const beine = [0, 1].map(() => new Glied(leib, B1, B2, abschnitt(0.075, 0.062, B1, HOSE, '#35333f'), abschnitt(0.06, 0.052, B2, '#35333f', '#2f2d38'), bunt));
  const schuhGeo = verbinde([
    verlauf(new THREE.SphereGeometry(1, 14, 10).scale(0.07, 0.055, 0.15).translate(0, -0.03, 0.06), '#2b2420', '#4b3a30'),
    faerbe(new THREE.CylinderGeometry(0.058, 0.055, 0.06, 12), '#4b3a30'),
  ]);
  const schuhe = [0, 1].map(() => new THREE.Mesh(schuhGeo, bunt));
  leib.add(...schuhe);

  schatten(leib);

  const wurzel = new THREE.Vector3(), ziel = new THREE.Vector3(), pol = new THREE.Vector3(), hinten = new THREE.Vector3(), hand = new THREE.Vector3();
  let gang = 0, lid = 0, ruh = 0;

  const z: Zaehler = {
    gruppe,
    ruhe: 0,
    springe() {
      ruh = z.ruhe;
    },
    takt(dt, zeit, geht, schritt) {
      gang += ((geht ? 1 : 0) - gang) * Math.min(1, dt * 6);
      ruh += (z.ruhe - ruh) * Math.min(1, dt * 0.8);
      const buch = 1 - glatt(0.82, 0.97, ruh);
      buchG.visible = stift.visible = buch > 0.5;

      // Hinauf zum Himmel, hinunter ins Buch: am Anfang hastig, später langsam, zum Schluss nur noch hinauf
      const tempo = misch(0.55, 0.17, ruh), zyk = (zeit * tempo) % 1, anteil = misch(0.38, 0.68, ruh);
      let oben = glatt(0, 0.09, zyk) * (1 - glatt(anteil, anteil + 0.09, zyk));
      oben = misch(oben, 1, 1 - buch);
      const schreibt = (1 - oben) * buch * (1 - gang);

      const ph = schritt * 1.15;
      const P = 1.0 + Math.cos(ph * 2) * 0.018 * gang;
      rumpf.position.y = P;
      rumpf.rotation.set(0.05 * gang + 0.07 * (1 - oben) * buch - 0.05 * oben * (1 - gang), Math.sin(ph) * 0.06 * gang, Math.sin(zeit * 0.5) * 0.012);
      const atem = Math.sin(zeit * misch(2.1, 1.1, ruh)) * 0.008;
      mantel.scale.set(1 + atem, 1, 1 + atem);

      for (let i = 0; i < 2; i++) {
        const sx = i ? 1 : -1, p = ph + i * Math.PI;
        const heb = Math.max(0, Math.sin(p)) * gang;
        wurzel.set(sx * 0.1, P - 0.04, 0);
        ziel.set(sx * 0.11, 0.075 + heb * 0.14, 0.03 - Math.cos(p) * 0.25 * gang);
        pol.set(sx * 0.08, 0.1, 1);
        beine[i].setze(wurzel, ziel, pol);
        beine[i].ende(schuhe[i].position);
        schuhe[i].rotation.set(heb * 0.5, sx * 0.06, 0);

        // Arme: links trägt er das Buch, rechts schreibt er. Ohne Buch liegen die Hände auf dem Rücken.
        wurzel.set(sx * 0.215, 0.39, 0);
        hinten.set(sx * 0.07, -0.02, -0.21);
        if (i === 0) ziel.set(-0.11, 0.155, 0.3);
        else ziel.set(0.045 + Math.sin(zeit * 11) * 0.028 * schreibt + 0.05 * (1 - schreibt), 0.215 + Math.sin(zeit * 7.3) * 0.008 * schreibt - 0.05 * (1 - schreibt), 0.315);
        ziel.lerp(hinten, 1 - buch);
        hand.set(sx * 0.29, -0.2, 0.04 + Math.cos(p) * 0.17);
        ziel.lerp(hand, gang * (1 - buch));
        pol.set(sx * 0.6, -0.5, -0.6);
        if (buch < 0.5) pol.set(sx * 0.8, 0.1, 0.3);
        arme[i].setze(wurzel, ziel, pol);
        arme[i].ende(haende[i].position, 0.045);
      }
      // Der Stift steckt in der rechten Hand und zeigt aufs Papier
      stift.position.copy(haende[1].position);
      stift.rotation.set(-0.5, 0, -0.35);

      // Kopf: Beim Schreiben schaut er ins Buch, sonst hinauf und sucht den Himmel ab
      const suchen = oben * Math.sin(zeit * misch(1.9, 0.22, ruh)) * misch(0.45, 0.28, ruh);
      kopfG.rotation.set(misch(misch(0.42, -0.62 + 0.18 * ruh, oben), 0.06, gang), suchen * (1 - gang), Math.sin(zeit * 0.4) * 0.04);
      const blinzeln = (zeit * 0.25 + 0.4) % 1 < 0.03;
      lid += ((blinzeln ? 1 : 0) - lid) * Math.min(1, dt * 30);
      for (const a of augen) a.scale.y = misch(1, 0.09, lid);
    },
  };
  return z;
}

// ---------- Das rennende Kind ----------

export interface Kind {
  gruppe: THREE.Group;
  /** Wo die Hand mit der Drachenschnur ist, in der Welt */
  hand: THREE.Vector3;
  /**
   * tempo: 0 = steht, 0.5 = geht, 1 = rennt. vorwaerts: 1 = mit langen Schritten, 0 = auf der Stelle.
   * haelt: hält die Drachenschnur mit beiden Händen und schaut hinauf.
   */
  takt(dt: number, zeit: number, tempo: number, schritt: number, vorwaerts: number, haelt: boolean): void;
}

/** Ein Kind in blauer Jacke, mit oranger Mütze und grünen Stiefeln. Es ist halb so gross wie die Wanderfigur. */
export function baueKind(): Kind {
  const gruppe = new THREE.Group();
  const leib = new THREE.Group();
  const rumpf = new THREE.Group();
  gruppe.add(leib);
  leib.add(rumpf);
  const bunt = wachMaterial({ vertexColors: true, immer: 1 });
  const HAUT_K = '#f3cfae', JACKE = '#3c76c9', JACKE_HELL = '#6a9fe3', JACKE_DUNKEL = '#2d5c9f', HOSE = '#6b5444', MUETZE = '#ef8a2e';

  // --- Jacke: kurz und weit, mit Reissverschluss, Taschen und der Kapuze, die hinten im Nacken liegt ---
  const jacke = new THREE.Mesh(
    verbinde([
      verlauf(falten(drehkoerper([[0.165, 0], [0.18, 0.035], [0.19, 0.15], [0.182, 0.27], [0.15, 0.35], [0.085, 0.395], [0, 0.405]], 22), 0.06, 0.04, 6).translate(0, -0.07, 0), JACKE_DUNKEL, JACKE_HELL),
      faerbe(new THREE.TorusGeometry(0.168, 0.022, 6, 22).rotateX(Math.PI / 2).translate(0, -0.065, 0), JACKE_DUNKEL),
      faerbe(new THREE.BoxGeometry(0.012, 0.36, 0.012).translate(0, 0.1, 0.188).rotateX(-0.05), '#e9e3d2'),
      faerbe(new THREE.BoxGeometry(0.075, 0.06, 0.02).translate(-0.095, 0.02, 0.17).rotateY(-0.45), JACKE_DUNKEL),
      faerbe(new THREE.BoxGeometry(0.075, 0.06, 0.02).translate(0.095, 0.02, 0.17).rotateY(0.45), JACKE_DUNKEL),
      // Die Kapuze liegt als dicker Wulst im Nacken
      verlauf(new THREE.TorusGeometry(0.1, 0.045, 8, 18, Math.PI * 1.25).rotateZ(-Math.PI * 0.125).rotateX(Math.PI / 2 + 0.35).translate(0, 0.33, -0.035), JACKE_DUNKEL, JACKE),
      faerbe(new THREE.TorusGeometry(0.085, 0.028, 8, 18).rotateX(Math.PI / 2).translate(0, 0.38, 0.01), JACKE_HELL),
    ]),
    bunt,
  );
  rumpf.add(jacke);

  // --- Kopf: rund, mit roten Wangen, Strähnen unter der Mütze, die Mütze mit Bommel ---
  const R = 0.15;
  const kopfG = new THREE.Group();
  kopfG.position.y = 0.53;
  rumpf.add(kopfG);
  const { kopf, augen } = baueKopf(R, bunt, { haut: HAUT_K, auge: 0.19, weit: 0.4, hoch: 0.0, wange: '#f29586' });
  const haar: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 9; k++) {
    const w = Math.PI + (k / 8 - 0.5) * 3.9, h = -0.05 + 0.12 * Math.sin(k * 1.9);
    haar.push(aufKopf(kugel(0.045, k % 2 ? '#7a4a2a' : '#8d5a33', 0.7, 1.3, 0.5).rotateZ(Math.sin(k * 2.3) * 0.5), R * 0.97, w, h));
  }
  const muetze = verbinde([
    verlauf(new THREE.SphereGeometry(R * 1.07, 22, 12, 0, Math.PI * 2, 0, 1.45).rotateX(-0.12).translate(0, 0.012, -0.008), '#d9731f', MUETZE),
    faerbe(new THREE.TorusGeometry(R * 1.02, 0.028, 8, 26).rotateX(Math.PI / 2 - 0.12).translate(0, 0.03, 0.0), '#f6a24c'),
    faerbe(new THREE.SphereGeometry(0.052, 12, 10).translate(0, R * 1.13, -0.03), '#fff3dd'),
  ]);
  kopfG.add(new THREE.Mesh(verbinde([kopf, ...haar, muetze]), bunt), ...augen);

  // --- Arme mit roten Fäustlingen, Beine mit grünen Stiefeln ---
  const A1 = 0.15, A2 = 0.14, B1 = 0.19, B2 = 0.19;
  const arme = [0, 1].map(() => new Glied(rumpf, A1, A2, abschnitt(0.05, 0.046, A1, JACKE_HELL, JACKE), abschnitt(0.046, 0.05, A2, JACKE, JACKE_HELL), bunt));
  const haende = [0, 1].map(() => new THREE.Mesh(kugel(0.045, '#d9473b', 1, 1.05, 0.9), bunt));
  rumpf.add(...haende);
  const beine = [0, 1].map(() => new Glied(leib, B1, B2, abschnitt(0.06, 0.054, B1, HOSE, '#5e4a3c'), abschnitt(0.052, 0.05, B2, '#5e4a3c', '#574436'), bunt));
  const stiefelGeo = verbinde([
    verlauf(new THREE.SphereGeometry(1, 12, 10).scale(0.058, 0.05, 0.095).translate(0, -0.035, 0.03), '#2f6e3c', '#3f9a55'),
    verlauf(new THREE.CylinderGeometry(0.058, 0.055, 0.1, 12).translate(0, 0.02, 0), '#3f9a55', '#56b36b'),
  ]);
  const stiefel = [0, 1].map(() => new THREE.Mesh(stiefelGeo, bunt));
  leib.add(...stiefel);
  schatten(leib);

  const hand = new THREE.Vector3();
  const wurzel = new THREE.Vector3(), ziel = new THREE.Vector3(), pol = new THREE.Vector3(), halteZiel = new THREE.Vector3();
  let lauf = 0, vor = 1, halten = 0, lid = 0;
  return {
    gruppe,
    hand,
    takt(dt, zeit, tempo, schritt, vorwaerts, haelt) {
      lauf += (tempo - lauf) * Math.min(1, dt * 7);
      vor += (vorwaerts - vor) * Math.min(1, dt * 5);
      halten += ((haelt ? 1 : 0) - halten) * Math.min(1, dt * 3);
      const ph = schritt * 1.6;
      const P = 0.43;
      // Beim Rennen federt es und lehnt sich nach vorn. Im Stehen wiegt es sich ein wenig.
      rumpf.position.y = P + Math.abs(Math.sin(ph)) * 0.045 * lauf - 0.012 * lauf;
      rumpf.rotation.set(0.2 * lauf * (0.4 + 0.6 * vor) - 0.06 * halten, Math.sin(ph) * 0.12 * lauf, Math.sin(ph) * 0.04 * lauf + Math.sin(zeit * 1.1) * 0.03 * (1 - lauf));
      const atem = Math.sin(zeit * (2 + lauf * 3)) * (0.01 + 0.012 * lauf);
      jacke.scale.set(1 + atem, 1, 1 + atem);

      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1, p = ph + i * Math.PI;
        const heb = Math.max(0, Math.sin(p)) * lauf;
        wurzel.set(s * 0.075, P - 0.03, 0);
        ziel.set(s * 0.08, 0.07 + heb * misch(0.16, 0.2, vor), 0.02 - Math.cos(p) * misch(0.04, 0.22, vor) * lauf);
        pol.set(s * 0.1, 0.1, 1);
        beine[i].setze(wurzel, ziel, pol);
        beine[i].ende(stiefel[i].position);
        stiefel[i].rotation.set(heb * 0.6, s * 0.08, 0);

        // Arme: beim Rennen angewinkelt und kräftig schwingend, sonst hängend. Mit der Schnur beide Hände vorn oben.
        wurzel.set(s * 0.17, 0.31, 0);
        ziel.set(s * misch(0.2, 0.16, lauf), misch(0.04, 0.17 + 0.05 * Math.cos(p), lauf), misch(0.02, 0.06 + Math.cos(p) * 0.17, lauf));
        halteZiel.set(i ? 0.08 : -0.03, i ? 0.47 : 0.38, i ? 0.26 : 0.23);
        ziel.lerp(halteZiel, halten);
        pol.set(s * 0.5, -0.3, -1);
        arme[i].setze(wurzel, ziel, pol);
        arme[i].ende(haende[i].position, 0.035);
      }
      // Der Kopf: im Rennen nach vorn, sonst schaut er sich um. Mit dem Drachen schaut er hinauf.
      kopfG.rotation.set(misch(-0.12 * lauf, -0.45, halten), Math.sin(zeit * 0.47) * 0.35 * (1 - lauf) * (1 - halten), Math.sin(zeit * 0.31) * 0.06 * (1 - lauf));
      const blinzeln = (zeit * 0.31 + 0.6) % 1 < 0.03;
      lid += ((blinzeln ? 1 : 0) - lid) * Math.min(1, dt * 30);
      for (const a of augen) a.scale.y = misch(1, 0.09, lid);
      gruppe.updateMatrixWorld();
      haende[1].getWorldPosition(hand);
    },
  };
}
