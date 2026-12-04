// Die Wanderfigur, die Fährfrau und die Fähre.
// Die Figuren sind bewusst schlicht: Mantel, Kapuze, zwei Augen. Sie tragen immer Farbe,
// auch wenn das Tal um sie herum noch schläft.

import * as THREE from 'three';
import { wachMaterial } from './material';
import { faerbe, verlauf, verbinde, drehkoerper, glatt } from './geo';

const schatten = (o: THREE.Object3D): void =>
  o.traverse((k) => {
    if ((k as THREE.Mesh).isMesh) k.castShadow = true;
  });

function augen(y: number, z: number, abstand: number): THREE.Mesh[] {
  const m = wachMaterial({ farbe: '#26252e', immer: 1 });
  return [-1, 1].map((s) => {
    const a = new THREE.Mesh(new THREE.SphereGeometry(0.027, 8, 6), m);
    a.scale.set(1, 1.45, 0.6);
    a.position.set(s * abstand, y, z);
    return a;
  });
}

/** Kugelschale, die vorne offen ist: Kapuze oder Haar. */
function schale(radius: number, offen: number, tief: number): THREE.BufferGeometry {
  return new THREE.SphereGeometry(radius, 18, 12, Math.PI / 2 + offen, Math.PI * 2 - offen * 2, 0, Math.PI * tief);
}

/** Saum, der nicht kreisrund ist, sondern in weichen Falten fällt. */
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
  geo.computeVertexNormals();
  // Die Naht des Drehkörpers glätten: Anfang und Ende teilen sich dieselbe Richtung
  const par = (geo as THREE.LatheGeometry).parameters;
  const n = geo.attributes.normal, m = par.points.length, ende = par.segments * m;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let j = 0; j < m; j++) {
    a.fromBufferAttribute(n, j).add(b.fromBufferAttribute(n, ende + j)).normalize();
    n.setXYZ(j, a.x, a.y, a.z);
    n.setXYZ(ende + j, a.x, a.y, a.z);
  }
  return geo;
}

export interface Wanderfigur {
  gruppe: THREE.Group;
  /** Wo der Funke in der Welt gerade schwebt */
  funkeOrt: THREE.Vector3;
  /** weich = true lässt die Farbe langsam in den Stoff ziehen, statt sie sofort zu setzen */
  setzeRang(fertig: boolean, weich?: boolean): void;
  takt(dt: number, zeit: number, geht: boolean, schritt: number, sitz: number, funke: number): void;
}

export function baueWanderfigur(schein: THREE.Texture): Wanderfigur {
  const gruppe = new THREE.Group();
  const leib = new THREE.Group();
  gruppe.add(leib);

  const stoff = wachMaterial({ vertexColors: true, immer: 1, farbe: '#9c9eab' });
  const stoffInnen = wachMaterial({ vertexColors: true, immer: 1, farbe: '#9c9eab', side: THREE.DoubleSide });

  const mantel = falten(
    drehkoerper([[0, 0.03], [0.5, 0.03], [0.53, 0.1], [0.48, 0.38], [0.38, 0.76], [0.28, 1.04], [0.2, 1.19], [0, 1.22]], 24),
    0.5, 0.07, 6,
  );
  verlauf(mantel, '#a9a9a9', '#ffffff');
  const kragen = verlauf(drehkoerper([[0.3, 0.95], [0.42, 0.91], [0.38, 1.03], [0.28, 1.17], [0.18, 1.26], [0, 1.28]], 24), '#e6e6e6', '#ffffff');
  const koerper = new THREE.Mesh(verbinde([mantel, kragen]), stoff);

  const kopf = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), wachMaterial({ farbe: '#f0d3b4', immer: 1 }));
  kopf.position.y = 1.39;

  const kapuzenGeo = faerbe(schale(0.245, 0.92, 0.74), '#c4c4c4');
  const kapuze = new THREE.Mesh(kapuzenGeo, stoffInnen);
  kapuze.scale.set(1.03, 1.07, 1.1);
  kapuze.position.set(0, 1.4, -0.025);
  const zipfel = new THREE.Mesh(faerbe(new THREE.ConeGeometry(0.105, 0.34, 10), '#c4c4c4'), stoff);
  zipfel.position.set(0, 1.6, -0.16);
  zipfel.rotation.x = -1.0;

  const schalFarbe = wachMaterial({ farbe: '#e2a23a', immer: 1 });
  const schal = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.058, 8, 20).rotateX(Math.PI / 2), schalFarbe);
  schal.position.y = 1.225;
  schal.scale.set(1, 1, 1.05);
  const schalEnde = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.46, 0.035).translate(0, -0.23, 0), schalFarbe);
  schalEnde.position.set(-0.11, 1.21, -0.2);

  leib.add(koerper, kopf, kapuze, zipfel, schal, schalEnde, ...augen(1.4, 0.187, 0.072));
  schatten(leib);

  // Der Funke: ein kleines Licht, das neben der Figur schwebt und mit dem Rang wächst
  const licht = new THREE.Group();
  const kern = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.4, 1.1) }));
  const funke = new THREE.Sprite(new THREE.SpriteMaterial({ map: schein, color: '#ffc46a', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  licht.add(kern, funke);
  gruppe.add(licht);

  const funkeOrt = new THREE.Vector3();
  const stoffZiel = new THREE.Color('#9c9eab');
  let neigung = 0;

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
    takt(dt, zeit, geht, schritt, sitz, groesse) {
      stoff.color.lerp(stoffZiel, Math.min(1, dt * 0.9));
      stoffInnen.color.copy(stoff.color);
      neigung += ((geht ? 1 : 0) - neigung) * Math.min(1, dt * 8);
      const hupf = Math.abs(Math.sin(schritt)) * 0.085 * neigung;
      leib.position.y = hupf - sitz * 0.3;
      leib.rotation.x = 0.09 * neigung;
      leib.rotation.z = Math.sin(schritt) * 0.05 * neigung;
      const atem = 1 + Math.sin(zeit * 1.5) * 0.008;
      leib.scale.set(1 + sitz * 0.12, (1 - sitz * 0.16) * atem, 1 + sitz * 0.12);
      schalEnde.rotation.x = -0.3 - 0.55 * neigung + Math.sin(zeit * 2.7) * 0.1;
      schalEnde.rotation.z = Math.sin(zeit * 1.9) * 0.12;
      licht.position.set(0.44 + Math.sin(zeit * 0.9) * 0.05, 1.14 + Math.sin(zeit * 1.7) * 0.06 - sitz * 0.42, 0.2 + Math.cos(zeit * 0.8) * 0.05 + sitz * 0.25);
      if (sitz > 0.01) licht.position.x *= 1 - sitz;
      funke.scale.setScalar(groesse);
      kern.scale.setScalar(0.7 + groesse * 0.22);
      gruppe.updateMatrixWorld();
      licht.getWorldPosition(funkeOrt);
    },
  };
}

export interface Figur {
  gruppe: THREE.Group;
  takt(dt: number, zeit: number, geht: boolean, stakt: boolean): void;
}

export function baueFaehrfrau(): Figur {
  const gruppe = new THREE.Group();
  const leib = new THREE.Group();
  gruppe.add(leib);

  const stoff = wachMaterial({ vertexColors: true, immer: 1 });
  const mantel = falten(
    drehkoerper([[0, 0.03], [0.47, 0.03], [0.5, 0.1], [0.43, 0.55], [0.33, 1.05], [0.25, 1.4], [0.18, 1.55], [0, 1.58]], 24),
    0.6, 0.06, 7,
  );
  verlauf(mantel, '#1f4f5c', '#3a8291');
  const tuch = verlauf(drehkoerper([[0.3, 1.25], [0.43, 1.2], [0.38, 1.36], [0.27, 1.53], [0.17, 1.63], [0, 1.65]], 24), '#5fa3ad', '#8cc4c6');
  const saum = faerbe(new THREE.TorusGeometry(0.485, 0.03, 6, 24).rotateX(Math.PI / 2).translate(0, 0.08, 0), '#d9b45e');
  const koerper = new THREE.Mesh(verbinde([mantel, tuch, saum]), stoff);

  const kopf = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), wachMaterial({ farbe: '#e9c4a2', immer: 1 }));
  kopf.position.y = 1.77;
  const haarFarbe = wachMaterial({ farbe: '#3a2c2a', immer: 1, side: THREE.DoubleSide });
  const haar = new THREE.Mesh(schale(0.222, 1.05, 0.62), haarFarbe);
  haar.position.set(0, 1.775, -0.01);
  const knoten = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), haarFarbe);
  knoten.position.set(0, 1.74, -0.22);

  // Breiter Strohhut mit rotem Band
  const hutGeo = verbinde([
    verlauf(new THREE.ConeGeometry(0.64, 0.27, 24, 1, true).translate(0, 0.135, 0), '#c9ad6a', '#ecd9a0'),
    faerbe(new THREE.CircleGeometry(0.64, 24).rotateX(Math.PI / 2), '#9c8450'),
    faerbe(new THREE.CylinderGeometry(0.325, 0.385, 0.045, 24, 1, true).translate(0, 0.12, 0), '#b84a36'),
  ]);
  const hut = new THREE.Mesh(hutGeo, wachMaterial({ vertexColors: true, immer: 1, side: THREE.DoubleSide }));
  hut.position.y = 1.9;
  hut.rotation.x = -0.06;

  // Die Stange zum Staken
  const stange = new THREE.Group();
  const stab = new THREE.Mesh(verlauf(new THREE.CylinderGeometry(0.028, 0.036, 3.5, 7), '#4f3d30', '#8a6a4c'), wachMaterial({ vertexColors: true, immer: 1 }));
  stab.position.y = 0.25;
  stange.add(stab);
  stange.position.set(0.5, 1.3, 0.08);
  stange.rotation.z = -0.07;

  leib.add(koerper, kopf, haar, knoten, hut, stange, ...augen(1.775, 0.187, 0.072));
  schatten(leib);

  let gang = 0, staken = 0;
  return {
    gruppe,
    takt(dt, zeit, geht, stakt) {
      gang += ((geht ? 1 : 0) - gang) * Math.min(1, dt * 6);
      staken += ((stakt ? 1 : 0) - staken) * Math.min(1, dt * 2);
      leib.position.y = Math.abs(Math.sin(zeit * 7.5)) * 0.06 * gang;
      leib.rotation.z = Math.sin(zeit * 7.5) * 0.035 * gang + Math.sin(zeit * 0.7) * 0.012;
      leib.rotation.x = 0.06 * gang + Math.sin(zeit * 1.1) * 0.1 * staken;
      leib.scale.y = 1 + Math.sin(zeit * 1.3) * 0.006;
      stange.rotation.x = Math.sin(zeit * 1.1 + 0.6) * 0.32 * staken;
      stange.position.y = 1.3 - 0.35 * staken * (0.5 + 0.5 * Math.sin(zeit * 1.1 + 2.2));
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
