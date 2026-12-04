// Der Flüsterwald: hohe Laubbäume mit geschlossenem Dach, ein Hohlweg mit Bach, der Mutterbaum
// und der zugewachsene Aufstieg zum Spiegelsee. Boden mit Wegen, See, Bach, Gras, Felsen, Himmel und Berge
// kommen aus denselben Bausteinen wie im Nebeltal. Jenseits des Sees liegt das Nebeltal.
//
// Lage (Norden ist -z): Anlegesteg im Süden bei z = 36 bis 45, der Weg führt nach Norden über das Moospolster,
// am Holzsammler vorbei zur Lichtung. Dahinter liegt der Hohlweg (z um -14), nur über den Wurzelsteg zu queren.
// Jenseits stehen der Mutterbaum im Nordwesten und am Fuss des Hangs der Aufstieg (x = 10, z = -33).

import * as THREE from 'three';
import { FLUESTERWALD } from '../stufen/fluesterwald';
import { u, wachMaterial, eigenMaterial, eigen, KOPF, AUSGABE, type Zusatz } from '../material';
import { zufall, glatt, misch, klemme, hash2, rausch, fbm, faerbe, verlauf, decke, zittere, verbinde, drehkoerper, dreheZu } from '../geo';
import { baueFaehrfrau, baueBoot, baueHolzsammler, type Boot, type Figur, type Sammler } from '../figuren';
import { Grundwelt, type Stimmung } from '../grundwelt';
import {
  WASSER_Y, kurve, abstandLinie, F, glsl, bodenZusatz, abstandKarte, seeFS, WELT_VS, BACH_FS,
  nadelbaum, fels, grasbueschel, type BodenOpt, type Platz,
} from '../bausteine';
import { hoehe as talHoehe } from './nebeltal';
import type { Klang } from '../audio';

const WECKBAR = FLUESTERWALD.weckbar, ORTE = FLUESTERWALD.orte;

/** Wo das Nebeltal liegt, von hier aus gesehen: sein Ursprung. Es liegt jenseits des Sees im Süden. */
const TAL = { x: -10, z: 166 };

// ---------- Lage der Dinge ----------

/** Der Hohlweg schneidet von West nach Ost durch den Wald. An seinem Grund fliesst der Bach. */
const HOHL_PUNKTE = [[-62, -12.2], [-36, -13.2], [-21, -13.9], [-10, -14.6], [2, -15.3], [14, -14.6], [28, -13.7], [62, -12.6]];
const HOHL = kurve(HOHL_PUNKTE, 6);
const hohlAbstand = (x: number, z: number): number => (z > -6 || z < -24 ? 99 : abstandLinie(x, z, HOHL));

const WEG_SUED = kurve([[-0.1, 36.2], [-1.6, 31], [-3.1, 25.5], [-3, 20], [-0.8, 15], [2.4, 11], [4.0, 6], [4.1, 1.2], [3.2, -3.4], [0.6, -7.0], [-3.2, -9.2], [-7.0, -9.9], [-9.4, -10.7]], 5);
const WEG_KLANG = kurve([[3.9, -0.6], [7.6, -4.6], [11.2, -7.0], [14.6, -8.6]], 5);
const WEG_NORD = kurve([[-10.5, -18.7], [-11.0, -21.6], [-10.0, -24.8], [-6.6, -27.6], [-1.0, -29.6], [4.6, -31.0], [8.8, -32.0], [10.2, -32.9]], 5);
const WEGE = [WEG_SUED, WEG_KLANG, WEG_NORD];
const wegAbstand = (x: number, z: number): number =>
  Math.abs(x) > 30 || z > 40 || z < -40 ? 99 : Math.min(abstandLinie(x, z, WEG_SUED), abstandLinie(x, z, WEG_KLANG), abstandLinie(x, z, WEG_NORD));

/** Der Wurzelsteg führt vom Süd- zum Nordrand des Hohlwegs. */
const WS = (() => {
  const ax = -9.4, az = -10.7, bx = -10.5, bz = -18.7, L = Math.hypot(bx - ax, bz - az);
  return { ax, az, bx, bz, L, dx: (bx - ax) / L, dz: (bz - az) / L, breit: 0.85, yA: 0, yB: 0 };
})();

/** Der Anlegesteg im See, das Boot daneben und die Fährfrau am Ufer */
const ANLEGER = { x0: -1.0, x1: 0.8, z0: 35.6, z1: 44.6, y: WASSER_Y + 0.66 };
const BOOT_ORT: [number, number] = [1.95, 42.0];
const FRAU_ORT: [number, number] = [-2.1, 36.0];

const MUTTER = { x: -15.5, z: -26.5 };
const LICHTUNG = { x: 7, z: -1 };
const KLANGBAUM = { x: 19.8, z: -7.0 };
/** Wo der Holzsammler steht: bei seinem Holzstapel, am Fuss des Hangs, und zum Schluss an der Lichtung */
const SAMMLER_ORT: [number, number] = [5.2, 9.4];
const SAMMLER_FUSS: [number, number] = [11.7, -32.2];
const SAMMLER_LICHTUNG: [number, number] = [10.0, 2.2];
const STAPEL = { x: 7.3, z: 10.6 };

/** Die Stufen den Hang hinauf und die Aussicht oben */
const AUF = kurve([[10.2, -32.9], [10.9, -37], [12.0, -41.5], [12.9, -45.2], [13.3, -48.2]], 6);
const AUF_N = 15;
const OBEN: [number, number] = [13.4, -49.6];

const aufAnleger = (x: number, z: number, rand: number): boolean =>
  x > ANLEGER.x0 + rand && x < ANLEGER.x1 - rand && z > ANLEGER.z0 - 0.5 && z < ANLEGER.z1 - rand;

/** Die Bucht: links und rechts des Sees steigen bewaldete Hügel an. */
function bucht(x: number, z: number): number {
  const ax = Math.abs(x);
  return -2.6 + glatt(46, 80, ax) * (14 + 4 * Math.sin(z * 0.05 + x * 0.01)) + Math.max(0, ax - 80) * 0.22;
}

export function hoehe(x: number, z: number): number {
  const ax = Math.abs(x);
  // Vom Ufer bis zum Fuss des Hangs steigt der Wald um etwa sechs Meter
  let h = 0.3 + (5.7 * (37 - z)) / 70;
  h += Math.sin(x * 0.11 + 0.7) * Math.cos(z * 0.09 + 1.3) * 0.6 + Math.sin(x * 0.27 - z * 0.19) * 0.25 + Math.sin(x * 0.63 + z * 0.41) * 0.07;
  // Die Lichtung ist eine flache Mulde
  h -= 0.35 * Math.exp(-((x - LICHTUNG.x) ** 2 + (z - LICHTUNG.z) ** 2) / 30);
  // Im Norden der Hang, darüber ein bewaldeter Rücken
  h += 9.5 * glatt(-33.2, -47.5, z) + 0.2 * Math.max(0, -47.5 - z);
  // Seitlich steigt der Wald zu Hügeln an
  const s = Math.max(0, ax - 22);
  h += s <= 30 ? 0.012 * s * s : 10.8 + 0.72 * (s - 30) - 0.004 * (s - 30) * (s - 30);
  // Der Hohlweg. Draussen an den Hügeln läuft er flach aus.
  h -= 3.0 * (1 - glatt(1.4, 3.6, hohlAbstand(x, z))) * (1 - glatt(34, 46, ax));
  // Ufer und See
  const see = glatt(35.5, 43, z);
  if (see > 0) h = misch(h, bucht(x, z), see);
  return h;
}

/** Gelände jenseits des Ufers: die Bucht und dahinter das Nebeltal */
function fernHoehe(x: number, z: number): number {
  return misch(bucht(x, z), talHoehe(x - TAL.x, z - TAL.z), glatt(100, 124, z));
}

WS.yA = hoehe(WS.ax, WS.az);
WS.yB = hoehe(WS.bx, WS.bz);

/** Höhe des Wurzelstegs an der Stelle s (0 bis L) */
const stegY = (s: number): number => misch(WS.yA, WS.yB, klemme(s / WS.L, 0, 1)) + 0.28 * Math.sin(Math.PI * klemme(s / WS.L, 0, 1)) + 0.12;

/** Ort auf einem Weg aus Strecken, t von 0 bis 1 nach der Länge gemessen. */
function aufStrecke(weg: number[][], t: number): { x: number; z: number; dreh: number } {
  const laengen = weg.slice(1).map((p, i) => Math.hypot(p[0] - weg[i][0], p[1] - weg[i][1]));
  let rest = klemme(t, 0, 1) * laengen.reduce((a, b) => a + b, 0);
  for (let i = 0; i < laengen.length; i++) {
    if (rest <= laengen[i] || i === laengen.length - 1) {
      const a = weg[i], b = weg[i + 1], k = laengen[i] > 1e-6 ? Math.min(1, rest / laengen[i]) : 1;
      return { x: misch(a[0], b[0], k), z: misch(a[1], b[1], k), dreh: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    }
    rest -= laengen[i];
  }
  return { x: weg[0][0], z: weg[0][1], dreh: 0 };
}
const laenge = (weg: number[][]): number => weg.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - weg[i][0], p[1] - weg[i][1]), 0);

/** Wo auf dem Aufstieg (in Metern) ein Punkt liegt, und wie weit er seitlich davon ist */
function aufAufstieg(x: number, z: number): { s: number; d: number } {
  let best = Infinity, bs = 0, weg = 0;
  for (let i = 0; i < AUF.length - 1; i++) {
    const ax = AUF[i][0], az = AUF[i][1], dx = AUF[i + 1][0] - ax, dz = AUF[i + 1][1] - az, l = Math.hypot(dx, dz);
    const t = klemme(((x - ax) * dx + (z - az) * dz) / (l * l), 0, 1);
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) {
      best = d;
      bs = weg + t * l;
    }
    weg += l;
  }
  return { s: bs, d: best };
}
const AUF_LAENGE = laenge(AUF);
const TRITT = AUF_LAENGE / AUF_N;

// ---------- Farben ----------

const ERDE = F('#5b4a33'), LAUB = F('#7d5836'), MOOS = F('#4b7530'), MOOS_HELL = F('#7aa244'), WIESE = F('#6c9a44'), WIESE_HELL = F('#93b255');
const HANG = F('#6a5139'), WAND = F('#46382a'), KIES = F('#7b7466'), FELS = F('#7e786f'), SAND = F('#c3b48c'), SEEGRUND = F('#56645c');

function bodenFarbe(x: number, z: number, h: number, steil: number, c: THREE.Color): THREE.Color {
  const n = fbm(x * 0.12 + 3.3, z * 0.12 - 1.1), m = fbm(x * 0.31 - 7.7, z * 0.31 + 2.2);
  c.copy(ERDE).lerp(LAUB, glatt(0.32, 0.62, m));
  c.lerp(MOOS, glatt(0.42, 0.66, n) * 0.85);
  c.lerp(MOOS_HELL, glatt(0.6, 0.78, n * 0.6 + m * 0.4) * 0.45);
  // Wo Licht hinkommt, wächst Gras: auf der Lichtung und am Ufer
  const offen = Math.max(1 - glatt(5.5, 10, Math.hypot(x - LICHTUNG.x, z - LICHTUNG.z)), glatt(27, 33, z));
  c.lerp(WIESE, offen * 0.85).lerp(WIESE_HELL, offen * glatt(0.4, 0.75, m) * 0.5);
  // Steile Hänge: Erde und Fels
  c.lerp(HANG, glatt(0.12, 0.3, steil) * 0.75);
  c.lerp(FELS, glatt(0.3, 0.5, steil + (n - 0.5) * 0.2));
  // Am Hang im Norden wächst Moos zwischen der Erde
  c.lerp(MOOS, glatt(-34, -42, z) * glatt(0.35, 0.6, n) * 0.6);
  // Die Wände des Hohlwegs: dunkle Walderde mit Moosflecken
  const wand = (1 - glatt(2.4, 4.2, hohlAbstand(x, z))) * glatt(0.12, 0.3, steil);
  c.lerp(WAND, wand * 0.7).lerp(MOOS, wand * glatt(0.4, 0.68, m * 0.7 + n * 0.3) * 0.6);
  // Am Grund des Hohlwegs Kiesel
  c.lerp(KIES, (1 - glatt(0.8, 1.8, hohlAbstand(x, z))) * 0.6 * (1 - glatt(30, 40, Math.abs(x))));
  if (z > 28) {
    c.lerp(SAND, 1 - glatt(WASSER_Y + 0.15, WASSER_Y + 0.9, h + (n - 0.5) * 0.3));
    c.lerp(SEEGRUND, 1 - glatt(WASSER_Y - 1.3, WASSER_Y - 0.15, h));
  }
  return c;
}

// Stimmung: schlafend graugrün und still, erwacht tiefes Grün mit goldenem Licht und kühlen Schatten
const STIMMUNG: Stimmung = {
  nebel: [F('#76817e'), F('#c4d4ae')],
  dunst: [F('#97a29f'), new THREE.Color(1.36, 1.12, 0.64)],
  sonne: [F('#c2ccd4'), F('#ffe2b0')],
  himmel: [F('#a2aca8'), F('#b2d4e4')],
  boden: [F('#62675f'), F('#7c7a48')],
  gegen: [F('#919c9e'), F('#9cc6d4')],
  dichte: [0.042, 0.012],
  sonneKraft: [0.7, 3.4],
  schatten: [0.5, 0.92],
  himmelKraft: [2.25, 1.75],
  gegenKraft: [0.45, 0.6],
};

const MITTE = new THREE.Vector3(0, 3, -1);

// ---------- Schattierungen ----------

/** Wege und Bachbett im Waldboden, dazu einzelne Blätter */
const BODEN: BodenOpt = {
  name: 'waldboden', von: [-46, -52], groesse: [92, 96], bett: '#5d5a4c', wegRand: '#59452f', weg: '#a48a63', kiesel: '#8f897c',
  extra: /* glsl */ `
    float blatt = smoothstep(0.66, 0.8, weich(vWelt.xz * 2.6 + 4.0)) * (1.0 - weg) * (1.0 - bett);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${glsl('#8a5a2c')} * (0.75 + 0.5 * rFein), blatt * 0.45);
    float zweig = smoothstep(0.9, 0.96, weich(vWelt.xz * vec2(7.0, 1.3) + 9.0)) * (1.0 - weg);
    diffuseColor.rgb *= 1.0 - zweig * 0.35;`,
};
const SEE_FS = seeFS({ tiefeVon: [-96, 20], tiefeGroesse: 192, ufer: 124, richtung: 1, gegenUfer: 34, gegenHoehe: 19 });

/** Stämme dicht vor der Kamera lösen sich in ein feines Raster auf, damit sie den Blick nicht verstellen. */
const NAH_AUS: Zusatz = {
  name: 'nahaus',
  kopf: '',
  farbe: /* glsl */ `
  float nahA = smoothstep(1.3, 3.4, distance(vWelt, cameraPosition));
  if (nahA < 0.999 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > nahA) discard;
`,
  uniforms: {},
};

/** Ein Lichtband, das an einem Körper entlangläuft: von oben (Krone) nach unten (Wurzeln). Additiv. */
const BAND_VS = /* glsl */ `
varying vec3 vWelt;
varying vec3 vN;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWelt = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const BAND_FS = /* glsl */ `
uniform float uBand;
uniform float uBreite;
uniform float uKraft;
uniform float uSchimmer;
uniform vec3 uFarbe;
varying vec3 vWelt;
varying vec3 vN;
void main() {
  float d = (vWelt.y - uBand) / uBreite;
  float b = exp(-d * d) * uKraft + uSchimmer;
  vec3 v = normalize(cameraPosition - vWelt);
  float rand = 0.45 + 0.55 * pow(1.0 - abs(dot(normalize(vN), v)), 1.4);
  gl_FragColor = vec4(uFarbe * b * rand, 1.0);
  ${AUSGABE}
}`;
const bandMaterial = (farbe: THREE.Color, breite: number): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { uBand: { value: -99 }, uBreite: { value: breite }, uKraft: { value: 0 }, uSchimmer: { value: 0 }, uFarbe: { value: farbe } },
    vertexShader: BAND_VS,
    fragmentShader: BAND_FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4,
  });

/** Lichtbahnen: schräge Kegel entlang der Sonne, die zu den Rändern hin weich auslaufen */
const STRAHL_VS = /* glsl */ `
varying vec3 vWelt;
varying vec3 vN;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWelt = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const STRAHL_FS = /* glsl */ `
uniform float uZeit;
uniform float uKraft;
varying vec3 vWelt;
varying vec3 vN;
varying vec2 vUv;
${KOPF}
void main() {
  vec3 v = normalize(cameraPosition - vWelt);
  float kante = pow(abs(dot(normalize(vN), v)), 2.2);
  float laengs = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.45, 0.95, vUv.y));
  float flimmer = 0.72 + 0.28 * sin(uZeit * 0.5 + vWelt.x * 0.21 + vWelt.z * 0.17);
  float streifen = 0.55 + 0.45 * weich(vec2(vUv.x * 9.0, vUv.y * 1.5 - uZeit * 0.02));
  // Aus der Nähe wird die Bahn durchsichtiger, damit sie die Figur nicht verschleiert
  float nah = smoothstep(2.5, 9.0, distance(cameraPosition, vWelt));
  float a = kante * laengs * flimmer * streifen * nah * uKraft;
  gl_FragColor = vec4(vec3(1.0, 0.8, 0.48) * a, 1.0);
  ${AUSGABE}
}`;

// ---------- Körper ----------

/** Hoher Laubbaum mit glattem Stamm und grosser, weicher Krone. Gibt den Körper und die Höhe des Stamms zurück. */
function waldbaum(saat: number): { geo: THREE.BufferGeometry; stamm: number; krone: number } {
  const r = zufall(saat * 31 + 7);
  const H = 10.2 + r() * 2.6;
  const teile: THREE.BufferGeometry[] = [];
  const bx = (r() - 0.5) * 0.7, bz = (r() - 0.5) * 0.7;
  const biege = (t: number) => Math.sin(t * Math.PI * 0.7);

  // Stamm mit Wurzelanlauf, unten Moos
  const stamm = new THREE.CylinderGeometry(0.24, 0.4, H, 10, 12).translate(0, H / 2, 0);
  const sp = stamm.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const t = sp.getY(i) / H, w = Math.atan2(sp.getX(i), sp.getZ(i));
    const f = 1 + 0.75 * Math.pow(1 - t, 7) * (0.65 + 0.35 * Math.sin(w * 5 + saat)) + 0.04 * Math.sin(w * 3 + t * 7);
    sp.setXYZ(i, sp.getX(i) * f + bx * biege(t), sp.getY(i), sp.getZ(i) * f + bz * biege(t));
  }
  stamm.computeVertexNormals();
  const holz = verlauf(stamm, '#5a5249', '#8f877a');
  const col = holz.attributes.color, moos = F('#56763a'), c = new THREE.Color();
  for (let i = 0; i < sp.count; i++) {
    const t = sp.getY(i) / H, w = Math.atan2(sp.getX(i), sp.getZ(i));
    // Moos wächst unten und auf der Wetterseite etwas höher hinauf
    const m = 1 - glatt(0.03, 0.16 + 0.08 * Math.cos(w - 2.4), t);
    c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).lerp(moos, m * 0.85);
    col.setXYZ(i, c.r, c.g, c.b);
  }
  teile.push(holz);

  // Starke Äste in die Krone
  const hoch = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  const aeste = 4;
  const astEnden: THREE.Vector3[] = [];
  for (let k = 0; k < aeste; k++) {
    const w = (k / aeste) * Math.PI * 2 + r() * 1.2, auf = 0.55 + r() * 0.35;
    const richtung = new THREE.Vector3(Math.cos(w), auf, Math.sin(w)).normalize();
    const lang = 3.2 + r() * 1.6;
    const ast = new THREE.CylinderGeometry(0.07, 0.17, lang, 6, 2).translate(0, lang / 2, 0);
    const y0 = H * (0.72 + r() * 0.2);
    ast.applyQuaternion(q.setFromUnitVectors(hoch, richtung)).translate(bx * biege(y0 / H), y0, bz * biege(y0 / H));
    teile.push(verlauf(ast, '#5f574c', '#827a6c'));
    astEnden.push(richtung.clone().multiplyScalar(lang).add(new THREE.Vector3(bx, y0, bz)));
  }

  // Krone aus grossen, weichen Laubkörpern
  const laub = (x: number, y: number, z: number, rad: number, k: number) => {
    const g = zittere(new THREE.IcosahedronGeometry(rad, 1), rad * 0.12, saat * 13 + k);
    g.scale(1, 0.7, 1).translate(x, y, z);
    teile.push(verlauf(g, '#2b5427', '#88b24e'));
  };
  astEnden.forEach((e, k) => laub(e.x, e.y + 0.6, e.z, 2.1 + r() * 0.8, k));
  for (let k = 0; k < 5; k++) {
    const w = (k / 5) * Math.PI * 2 + r(), d = 1.6 + r() * 1.8;
    laub(bx + Math.cos(w) * d, H + 1.0 + r() * 2.4, bz + Math.sin(w) * d, 1.9 + r() * 0.9, k + 10);
  }
  laub(bx, H + 3.4, bz, 2.6, 30);
  return { geo: verbinde(teile), stamm: H, krone: H + 5.4 };
}

/** Farn: sieben Wedel, die sich nach aussen biegen. Jeder Wedel trägt wechselständige Fiedern. */
function farn(saat: number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], nor: number[] = [];
  const r = zufall(saat * 17 + 3);
  const unten = F('#2f5a26'), oben = F('#8cb755'), c = new THREE.Color();
  const ecke = (x: number, y: number, z: number, t: number) => {
    pos.push(x, y, z);
    c.copy(unten).lerp(oben, t);
    col.push(c.r, c.g, c.b);
    nor.push(0, 1, 0);
  };
  const wedel = 7;
  for (let f = 0; f < wedel; f++) {
    const w = (f / wedel) * Math.PI * 2 + r() * 0.5, L = 0.75 + r() * 0.35, H = 0.42 + r() * 0.2;
    const ca = Math.cos(w), sa = Math.sin(w);
    const punkt = (t: number): [number, number, number] => {
      const d = L * t, y = H * Math.sin(t * Math.PI * 0.62) - 0.12 * t * t;
      return [ca * d, y, sa * d];
    };
    const n = 8;
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, a = punkt(t0), b = punkt(t1);
      const breit = 0.16 * (1 - t0) + 0.03;
      for (const seite of [-1, 1]) {
        // Fieder: ein spitzes Blatt quer zum Wedel, leicht nach unten geneigt
        const sx = -sa * seite * breit, sz = ca * seite * breit;
        const m: [number, number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
        ecke(a[0], a[1], a[2], t0);
        ecke(b[0], b[1], b[2], t1);
        ecke(m[0] + sx, m[1] - breit * 0.35, m[2] + sz, (t0 + t1) / 2 + 0.15);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Pilz mit hellem Stiel und gewölbtem Hut */
function pilz(saat: number): THREE.BufferGeometry {
  const r = zufall(saat * 5 + 1);
  const hoch = 0.12 + r() * 0.08, breit = 0.07 + r() * 0.04;
  return verbinde([
    verlauf(new THREE.CylinderGeometry(0.018, 0.026, hoch, 6).translate(0, hoch / 2, 0), '#d8ccb0', '#f2e8d2'),
    verlauf(drehkoerper([[0.02, 0], [breit, 0.005], [breit * 0.92, 0.03], [breit * 0.6, 0.06], [0, 0.07]], 10).translate(0, hoch - 0.01, 0), '#b87a32', '#e8a550'),
  ]);
}

/** Holzscheit, quer zur x-Achse liegend, mit hellen Schnittflächen */
function scheit(r: number, lang: number): THREE.BufferGeometry {
  return verbinde([
    verlauf(new THREE.CylinderGeometry(r, r * 1.05, lang, 9, 1, true).rotateZ(Math.PI / 2), '#4f3d2e', '#7d6248'),
    faerbe(new THREE.CircleGeometry(r * 0.96, 9).rotateY(Math.PI / 2).translate(lang / 2, 0, 0), '#d2b285'),
    faerbe(new THREE.CircleGeometry(r * 0.96, 9).rotateY(-Math.PI / 2).translate(-lang / 2, 0, 0), '#c9a878'),
  ]);
}

// ---------- Der Wald ----------

interface Baum {
  x: number;
  z: number;
  y: number;
  s: number;
  form: number;
  matrix: THREE.Matrix4;
}

export class Fluesterwald extends Grundwelt {
  boot!: Boot;
  faehrfrau!: Figur;
  sammler!: Sammler;
  gelaende!: THREE.Mesh;
  /** Der Weg die Stufen hinauf, vom Fuss des Hangs bis oben */
  aufstiegWeg: number[][] = [AUF[0], ...AUF.slice(1), OBEN];

  private formen: { geo: THREE.BufferGeometry; stamm: number; krone: number }[] = [];
  private baeume: Baum[] = [];
  private stammGitter = new Map<number, number[][]>();
  private kronenMat!: THREE.Material;
  private farnMat: THREE.Material[] = [];
  private pilzMat!: THREE.Material;
  private pilzLichter: THREE.Sprite[] = [];
  private strahlMat!: THREE.ShaderMaterial;
  private strahlStaub!: THREE.Points;
  private staub!: THREE.Points;
  private sporen!: THREE.Points;
  private steg = new THREE.Group();
  private mutterBand!: THREE.ShaderMaterial;
  private mutterT = -1;
  private mutterOben = 0;
  private mutterUnten = 0;
  private klanghoelzer: { g: THREE.Group; p: number; f: number }[] = [];
  private klangMat!: THREE.Material;
  private dickicht!: THREE.InstancedMesh;
  private dickichtTeile: { x: number; y: number; z: number; s: number; rot: number; ax: number; az: number }[] = [];
  private dickichtStand = -1;
  private tritte: THREE.Mesh[] = [];
  private trittZeit: number[] = [];
  /** Wie viele Stufen liegen (für den Weg hinauf) */
  private gelegt = 0;
  private stapel!: THREE.Group;
  private voegel: { g: THREE.Group; r: number; h: number; p: number; v: number; x: number; z: number }[] = [];
  private blaetter!: THREE.InstancedMesh;
  private blattDaten: { x: number; z: number; p: number; v: number }[] = [];
  private spuren!: THREE.InstancedMesh;
  private spurZeit: number[] = [];
  private spurNr = 0;
  private letzteSpur = [0, 0];
  private spurSeite = 1;
  private zeit = 0;
  private hilfM = new THREE.Matrix4();
  private hilfQ = new THREE.Quaternion();
  private hilfV = new THREE.Vector3();
  private hilfS = new THREE.Vector3();
  // Der Holzsammler: wohin er gerade geht
  private sammlerWeg: number[][] | null = null;
  private sammlerS = 0;
  private sammlerGeht = false;
  private sammlerSchritt = 0;
  private sammlerBlick = 0;
  // Das wandernde Licht der Körperreise
  private koerperBand!: THREE.Mesh;
  private koerperMat!: THREE.ShaderMaterial;
  private koerperKraft = 0;
  private koerperBaum: { oben: number; unten: number; mutter: boolean } | null = null;
  private koerperOrt = new THREE.Vector3(0, -99, 0);
  private ring!: THREE.Mesh;
  private ringGlanz!: THREE.Sprite;

  constructor(mobil: boolean) {
    super(mobil, WECKBAR, ORTE, STIMMUNG);
    this.ankunft = { x: -0.1, z: 40.5, dreh: Math.PI, blick: 0 };
    this.startBlick = { ort: new THREE.Vector3(2.5, 5.4, 57), blick: new THREE.Vector3(0, 5.2, 18), schwenk: 3 };
    this.kameraRand = 0.5;
    this.schwadenRest = 0;
    this.baueLicht(MITTE);
    this.baueHimmel();
    this.baueGelaende();
    this.baueWasser();
    this.baueBaeume();
    this.bauePflanzen();
    this.baueOrte();
    this.baueWeckbares();
    this.baueAnleger();
    this.baueFerne();
    this.baueLuft();
    this.baueZeiger();
    this.baueKoerperLicht();
  }

  hoehe(x: number, z: number): number {
    return hoehe(x, z);
  }

  get begegnung(): THREE.Group {
    return this.sammler.gruppe;
  }

  kameraDecke(x: number, z: number): number {
    const h = hoehe(x, z);
    // Unter dem Blätterdach bleibt die Kamera unter den Kronen. Über der Lichtung und am Ufer ist der Himmel offen.
    const lichtung = 1 - glatt(6, 10, Math.hypot(x - LICHTUNG.x, z - LICHTUNG.z));
    return h + misch(8.6, 13, lichtung) + glatt(31, 37, z) * 60;
  }

  protected plattform(x: number, z: number): number {
    if (aufAnleger(x, z, -0.05)) return ANLEGER.y;
    if (this.wachZiel.steg) {
      const dx = x - WS.ax, dz = z - WS.az;
      const s = dx * WS.dx + dz * WS.dz, t = dx * WS.dz - dz * WS.dx;
      if (s > -0.4 && s < WS.L + 0.4 && Math.abs(t) < WS.breit + 0.1) return stegY(s);
    }
    if (this.gelegt > 0) {
      const a = aufAufstieg(x, z);
      if (a.d < 1.1) {
        const i = Math.floor(a.s / TRITT - 0.5);
        if (i >= 0 && i < this.gelegt) {
          const p = aufStrecke(AUF, (i + 0.5) / AUF_N);
          return hoehe(p.x, p.z) + 0.24;
        }
      }
    }
    return -Infinity;
  }

  begehbar(x: number, z: number): boolean {
    if (aufAnleger(x, z, 0.14)) return true;
    if (Math.abs(x) > 27 || z > 37.6) return false;
    // Die Stufen hinauf und die Aussicht oben
    if (this.gelegt >= AUF_N && (aufAufstieg(x, z).d < 0.95 || Math.hypot(x - OBEN[0], z - OBEN[1]) < 2.4)) return true;
    if (z < -33.4) return false;
    if (this.wachZiel.steg) {
      const dx = x - WS.ax, dz = z - WS.az;
      const s = dx * WS.dx + dz * WS.dz, t = dx * WS.dz - dz * WS.dx;
      if (s > -0.5 && s < WS.L + 0.5 && Math.abs(t) < WS.breit - 0.1) return true;
    }
    if (hohlAbstand(x, z) < 3.3) return false;
    if (hoehe(x, z) < WASSER_Y + 0.12) return false;
    return !this.stammImWeg(x, z);
  }

  private stammImWeg(x: number, z: number): boolean {
    if (Math.hypot(x - MUTTER.x, z - MUTTER.z) < 2.1) return true;
    const liste = this.stammGitter.get(Math.floor(x / 4) * 1000 + Math.floor(z / 4));
    if (!liste) return false;
    for (const [bx, bz, r] of liste) if ((x - bx) ** 2 + (z - bz) ** 2 < r * r) return true;
    return false;
  }

  // ---------- Aufbau ----------

  private baueGelaende(): void {
    const seg = this.mobil ? 150 : 220;
    const geo = new THREE.PlaneGeometry(2, 2, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    // In der Mitte ist das Netz fein, zu den Rändern hin wird es gröber. Im Süden endet es im See.
    for (let i = 0; i < pos.count; i++) {
      const a = pos.getX(i), b = pos.getZ(i);
      const x = 122 * (0.55 * a + 0.45 * a * a * a);
      const z = -3 + (b < 0 ? 118 : 52) * (0.6 * b + 0.4 * b * b * b);
      pos.setXYZ(i, x, hoehe(x, z), z);
    }
    geo.computeVertexNormals();
    const nor = geo.attributes.normal;
    const farben = new Float32Array(pos.count * 3);
    const c = this.farbe;
    for (let i = 0; i < pos.count; i++) {
      bodenFarbe(pos.getX(i), pos.getZ(i), pos.getY(i), 1 - nor.getY(i), c);
      farben.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(farben, 3));
    const karte = abstandKarte(BODEN.von, BODEN.groesse, wegAbstand, (x, z) => hohlAbstand(x, z) + 4 * glatt(30, 40, Math.abs(x)));
    this.texturen.push(karte);
    this.gelaende = new THREE.Mesh(geo, wachMaterial({ vertexColors: true, detail: 1, zusatz: bodenZusatz(karte, BODEN) }));
    this.gelaende.receiveShadow = true;
    this.scene.add(this.gelaende);
    this.klickbar.push(this.gelaende);
  }

  private baueWasser(): void {
    // Tiefenkarte des Sees zwischen Wald und Nebeltal
    const k = 384, daten = new Uint8Array(k * k);
    for (let j = 0; j < k; j++) {
      for (let i = 0; i < k; i++) {
        const x = -96 + ((i + 0.5) / k) * 192, z = 20 + ((j + 0.5) / k) * 192;
        const h = z < 46 ? hoehe(x, z) : fernHoehe(x, z);
        daten[j * k + i] = klemme(((h + 3) / 6) * 255, 0, 255);
      }
    }
    const tiefe = new THREE.DataTexture(daten, k, k, THREE.RedFormat);
    tiefe.magFilter = tiefe.minFilter = THREE.LinearFilter;
    tiefe.needsUpdate = true;
    this.texturen.push(tiefe);
    const see = new THREE.Mesh(
      new THREE.PlaneGeometry(800, 320).rotateX(-Math.PI / 2),
      eigenMaterial({ uniforms: { uTiefe: { value: tiefe } }, vertexShader: WELT_VS, fragmentShader: SEE_FS, transparent: true, depthWrite: false }),
    );
    see.position.set(0, WASSER_Y, 150);
    see.renderOrder = -2;
    this.scene.add(see);

    // Der Bach am Grund des Hohlwegs, von West nach Ost. Er entspringt im Westen zwischen Steinen und verliert sich im Osten.
    const lauf = kurve(HOHL_PUNKTE, 24).filter((q) => q[0] > -31 && q[0] < 44), n = lauf.length - 1;
    const quelle = lauf[0], stein = wachMaterial({ vertexColors: true, kantig: true });
    [[-0.9, 0.3, 1.1, 0], [0.5, -0.7, 0.8, 1], [0.3, 0.9, 0.65, 2], [-1.6, -0.6, 0.55, 0]].forEach(([dx, dz, gr, f]) => {
      const m = new THREE.Mesh(fels(4 + f), stein);
      m.scale.set(gr, gr * 0.75, gr);
      m.rotation.y = dx * 2;
      this.stelle(m, quelle[0] + dx, quelle[1] + dz, -0.15 * gr);
    });
    const p: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const a = lauf[i], vor = lauf[Math.min(n, i + 1)], nach = lauf[Math.max(0, i - 1)];
      const tx = vor[0] - nach[0], tz = vor[1] - nach[1], l = Math.hypot(tx, tz);
      const nx = -tz / l, nz = tx / l;
      const b = 0.62 + 0.12 * Math.sin(i * 0.45);
      const y = hoehe(a[0], a[1]) + 0.2;
      p.push(a[0] - nx * b, y, a[1] - nz * b, a[0] + nx * b, y, a[1] + nz * b);
      uv.push(0, i / n, 1, i / n);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    // Der Bach fliesst immer. Er fängt erst an zu glänzen, wenn der Wald erwacht.
    const bach = new THREE.Mesh(
      g,
      eigenMaterial({ uniforms: { uFortschritt: { value: 1 }, uAnfang: { value: 0.05 }, uMatt: { value: 0.8 } }, vertexShader: WELT_VS, fragmentShader: BACH_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    );
    bach.renderOrder = -1;
    this.scene.add(bach);
  }

  /** Wo ein grosser Baum stehen darf */
  private platzFuerBaum(x: number, z: number): boolean {
    if (z > 33.5 && Math.abs(x) < 14) return false;
    if (z > 36) return false;
    if (wegAbstand(x, z) < 2.9) return false;
    if (hohlAbstand(x, z) < 4.4) return false;
    if (Math.hypot(x - LICHTUNG.x, z - LICHTUNG.z) < 9.5) return false;
    for (const o of ORTE) if (Math.hypot(x - o.x, z - o.z) < 4.2) return false;
    if (Math.hypot(x - SAMMLER_ORT[0], z - SAMMLER_ORT[1]) < 4.5 || Math.hypot(x - STAPEL.x, z - STAPEL.z) < 3) return false;
    if (Math.hypot(x - MUTTER.x, z - MUTTER.z) < 9) return false;
    if (Math.hypot(x - KLANGBAUM.x, z - KLANGBAUM.z) < 4.5 || Math.hypot(x - 15.5, z + 9.5) < 3.5) return false;
    if (aufAufstieg(x, z).d < 3.4 || Math.hypot(x - OBEN[0], z - OBEN[1]) < 4.5) return false;
    if (Math.hypot(x - SAMMLER_FUSS[0], z - SAMMLER_FUSS[1]) < 3) return false;
    const h = hoehe(x, z);
    return h > WASSER_Y + 0.6 && h < 34;
  }

  private baueBaeume(): void {
    const r = this.rnd;
    this.formen = [waldbaum(1), waldbaum(2), waldbaum(3)];
    const ziel = this.mobil ? 190 : 270;
    for (let i = 0; i < 9000 && this.baeume.length < ziel; i++) {
      const x = (r() * 2 - 1) * 72, z = -82 + r() * 118;
      const innen = Math.abs(x) < 30 && z > -40;
      if (!innen && r() < 0.35) continue;
      if (!this.platzFuerBaum(x, z)) continue;
      const abstand = innen ? 5.6 : 7.2;
      if (this.baeume.some((b) => (b.x - x) ** 2 + (b.z - z) ** 2 < abstand * abstand)) continue;
      const form = Math.floor(r() * 3), s = 0.88 + r() * 0.36, y = hoehe(x, z) - 0.2;
      const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 6.28, 0)), new THREE.Vector3(s, s * (0.92 + r() * 0.2), s));
      this.baeume.push({ x, z, y, s, form, matrix });
    }
    // Freie Sicht für die Kamera, die zu Beginn des Aufstiegs von schräg unten auf den Hang blickt
    this.baeume = this.baeume.filter((b) => abstandLinie(b.x, b.z, [[1.2, -19.8], AUF[0]]) > 2.8);
    // Die Kronen wiegen sich erst, wenn das Blätterdach erwacht ist
    this.kronenMat = wachMaterial({ vertexColors: true, kantig: true, wind: 0.002, zusatz: NAH_AUS });
    this.formen.forEach((f, k) => {
      const liste = this.baeume.filter((b) => b.form === k);
      const mesh = new THREE.InstancedMesh(f.geo, this.kronenMat, Math.max(1, liste.length));
      liste.forEach((b, i) => {
        mesh.setMatrixAt(i, b.matrix);
        mesh.setColorAt(i, new THREE.Color(1, 0.96 + hash2(i, k) * 0.08, 0.92 + hash2(k, i) * 0.12));
      });
      mesh.count = liste.length;
      mesh.castShadow = mesh.receiveShadow = true;
      this.scene.add(mesh);
    });
    for (const b of this.baeume) {
      if (Math.abs(b.x) > 34 || b.z < -52) continue;
      const rad = 0.5 * b.s;
      this.hindernisse.push({ x: b.x, z: b.z, r: rad, y0: b.y, y1: b.y + this.formen[b.form].stamm * b.s });
      this.merkeStamm(b.x, b.z, rad + 0.25);
    }
    this.merkeStamm(KLANGBAUM.x, KLANGBAUM.z, 0.75);
  }

  private merkeStamm(x: number, z: number, r: number): void {
    for (let gx = Math.floor((x - r) / 4); gx <= Math.floor((x + r) / 4); gx++) {
      for (let gz = Math.floor((z - r) / 4); gz <= Math.floor((z + r) / 4); gz++) {
        const k = gx * 1000 + gz;
        if (!this.stammGitter.has(k)) this.stammGitter.set(k, []);
        this.stammGitter.get(k)!.push([x, z, r]);
      }
    }
  }

  private bauePflanzen(): void {
    const r = this.rnd;
    const c = this.farbe;
    const amUfer = (z: number) => glatt(27, 33, z);

    // Gras: auf der Lichtung, am Ufer und als Saum entlang der Wege. Unter den Bäumen nur vereinzelt.
    const grasListe = this.sammle(this.mobil ? 11000 : 26000, () => {
      const x = (r() * 2 - 1) * 30, z = -33 + r() * 71;
      const h = hoehe(x, z);
      if (h < WASSER_Y + 0.3 || aufAnleger(x, z, -0.3)) return null;
      const wd = wegAbstand(x, z);
      if (wd < 0.95 + r() * 0.4 || hohlAbstand(x, z) < 3.2) return null;
      const licht = Math.max(1 - glatt(6, 10, Math.hypot(x - LICHTUNG.x, z - LICHTUNG.z)), amUfer(z), (1 - glatt(1.3, 2.8, wd)) * 0.6);
      if (r() > Math.max(0.05, licht)) return null;
      c.copy(WIESE).lerp(WIESE_HELL, rausch(x * 0.3, z * 0.3) * 0.6).lerp(MOOS, (1 - licht) * 0.5).multiplyScalar(0.9 + r() * 0.3);
      const s = 0.8 + r() * 0.7;
      return { x, y: h - 0.02, z, s, sy: s * (0.7 + r() * 0.8), rot: r() * 6.28, farbe: c.clone() };
    });
    this.gras = this.setze(grasbueschel(), wachMaterial({ vertexColors: true, wind: 0.16, side: THREE.DoubleSide, normalOben: true }), grasListe);
    this.gras.frustumCulled = false;
    this.grasVoll = grasListe.length;

    // Farne: wachsen erst, wenn der Farngrund erwacht ist. Drei Gruppen rollen sich nacheinander auf.
    const farnOrt = WECKBAR.find((w) => w.id === 'farn')!;
    const farne = this.sammle(this.mobil ? 600 : 1150, () => {
      const x = (r() * 2 - 1) * 30, z = -46 + r() * 76;
      if (z < -33 && (aufAufstieg(x, z).d < 1.5 || Math.abs(x) > 24)) return null;
      const nah = Math.hypot(x - farnOrt.x, z - farnOrt.z) < 15 || z < -33;
      if (!nah && r() < 0.5) return null;
      if (wegAbstand(x, z) < 1.4 || hohlAbstand(x, z) < 1.8) return null;
      if (Math.hypot(x - LICHTUNG.x, z - LICHTUNG.z) < 5 || amUfer(z) > 0.5) return null;
      for (const o of ORTE) if (Math.hypot(x - o.x, z - o.z) < 2.6) return null;
      if (Math.hypot(x - MUTTER.x, z - MUTTER.z) < 3 || this.stammImWeg(x, z)) return null;
      const t = 0.85 + r() * 0.3;
      return { x, y: hoehe(x, z) - 0.03, z, s: 0.8 + r() * 0.8, rot: r() * 6.28, neig: (r() - 0.5) * 0.15, farbe: new THREE.Color(t, t, t * (0.9 + r() * 0.15)) };
    });
    for (let k = 0; k < 3; k++) {
      const m = wachMaterial({ vertexColors: true, wind: 0.09, side: THREE.DoubleSide, normalOben: true });
      eigen(m).uWachsen.value = 0.001;
      this.farnMat.push(m);
      this.setze(farn(k + 1), m, farne.filter((_, i) => i % 3 === k)).frustumCulled = false;
    }

    // Moospolster an Stämmen und Steinen
    const moosGeo = decke(verlauf(zittere(new THREE.IcosahedronGeometry(0.5, 1), 0.06, 4).scale(1, 0.4, 1), '#305626', '#5f8c3a'), '#76a347', 0.78, 0.5);
    this.setze(moosGeo, wachMaterial({ vertexColors: true }), this.sammle(this.mobil ? 110 : 190, () => {
      const b = this.baeume[Math.floor(r() * this.baeume.length)];
      if (!b || Math.abs(b.x) > 32 || b.z < -36) return null;
      const w = r() * 6.28, d = 0.55 + r() * 0.9;
      const x = b.x + Math.cos(w) * d, z = b.z + Math.sin(w) * d;
      if (wegAbstand(x, z) < 1.2) return null;
      return { x, y: hoehe(x, z) - 0.05, z, s: 0.6 + r() * 0.9, sy: 0.6 + r() * 0.6, rot: r() * 6.28 };
    }), true);

    // Felsen mit Moosdecke
    const stein = wachMaterial({ vertexColors: true, kantig: true });
    [fels(4), fels(5), fels(6)].forEach((geo) => {
      this.setze(geo, stein, this.sammle(this.mobil ? 14 : 22, () => {
        const x = (r() * 2 - 1) * 30, z = -32 + r() * 64;
        if (wegAbstand(x, z) < 1.8 || hohlAbstand(x, z) < 3.4 || this.stammImWeg(x, z) || amUfer(z) > 0.6) return null;
        if (Math.hypot(x - LICHTUNG.x, z - LICHTUNG.z) < 4) return null;
        const s = r() < 0.25 ? 1.3 + r() * 1.1 : 0.4 + r() * 0.7, y = hoehe(x, z) - 0.1 * s;
        return { x, y, z, s, sy: s * (0.6 + r() * 0.5), rot: r() * 6.28, neig: (r() - 0.5) * 0.3 };
      }), true);
    });

    // Umgestürzte Stämme, mit Moos bedeckt
    const liegend = wachMaterial({ vertexColors: true, zusatz: NAH_AUS });
    for (const [x, z, w, lang] of [[-17, 6, 0.4, 7], [16, 20, -0.7, 6], [-19, -5, 1.2, 6.5], [20, -22, 0.2, 7.5]] as const) {
      const g = decke(verlauf(zittere(new THREE.CylinderGeometry(0.42, 0.5, lang, 10, 4).rotateZ(Math.PI / 2), 0.04, x), '#4d4339', '#7a6e60'), '#5d8a3a', 0.62, 0.85);
      const m = new THREE.Mesh(g, liegend);
      m.rotation.y = w;
      this.stelle(m, x, z, 0.22);
      const dx = Math.cos(w), dz = -Math.sin(w);
      for (let s = -lang / 2; s <= lang / 2; s += 0.8) this.merkeStamm(x + dx * s, z + dz * s, 0.6);
    }

    this.baueAtemblumen();
  }

  private baueOrte(): void {
    const [o1, o2, o3] = ORTE;
    const moos = wachMaterial({ vertexColors: true });
    // Ort 1: ein weiches Moospolster
    // Mehrere weiche Buckel, die ineinander wachsen
    const buckel = (n: number, gross: number, saat: number): THREE.BufferGeometry => {
      const teile: THREE.BufferGeometry[] = [];
      for (let i = 0; i < n; i++) {
        const w = i * 2.4 + saat, d = i === 0 ? 0 : gross * (0.55 + hash2(i, saat) * 0.3);
        const r = i === 0 ? gross : gross * (0.45 + hash2(saat, i) * 0.25);
        teile.push(zittere(new THREE.IcosahedronGeometry(r, 2), r * 0.06, saat * 7 + i).scale(1, 0.34, 1).translate(Math.cos(w) * d, 0, Math.sin(w) * d));
      }
      return decke(verlauf(verbinde(teile), '#2c4f22', '#557f34'), '#6d9a42', 0.72, 0.55);
    };
    this.stelle(new THREE.Mesh(buckel(6, 1.15, 3), moos), o1.x, o1.z, -0.06);
    for (let i = 0; i < 4; i++) {
      const w = (i / 4) * Math.PI * 2 + 0.9, d = 2.3 + hash2(i, 3) * 0.7;
      this.stelle(new THREE.Mesh(buckel(2, 0.34 + hash2(i, 4) * 0.2, i + 11), moos), o1.x + Math.cos(w) * d, o1.z + Math.sin(w) * d, -0.06);
    }
    // Ort 2: ein niedriger Baumstumpf auf der Lichtung
    const stumpf = verbinde([
      decke(verlauf(zittere(new THREE.CylinderGeometry(0.62, 0.78, 0.26, 12, 2).translate(0, 0.13, 0), 0.03, 2), '#4d3d2e', '#6e5a45'), '#5d8a3a', 0.3, 0.3),
      faerbe(new THREE.CylinderGeometry(0.6, 0.6, 0.02, 14).translate(0, 0.265, 0), '#c8a879'),
      faerbe(new THREE.TorusGeometry(0.4, 0.012, 4, 20).rotateX(Math.PI / 2).translate(0, 0.277, 0), '#a8885c'),
      faerbe(new THREE.TorusGeometry(0.2, 0.012, 4, 16).rotateX(Math.PI / 2).translate(0, 0.277, 0), '#a8885c'),
    ]);
    this.stelle(new THREE.Mesh(stumpf, wachMaterial({ vertexColors: true })), o2.x, o2.z, -0.1);
    // Ort 3: ein Moosbett zwischen den Wurzeln des Mutterbaums
    this.stelle(new THREE.Mesh(buckel(4, 0.9, 12), moos), o3.x, o3.z, -0.08);

    // Der Holzsammler hat seinen Stapel neben dem Weg, mit einem Hackklotz
    this.stapel = new THREE.Group();
    const sg = scheit(0.15, 1.25), holz = wachMaterial({ vertexColors: true });
    for (let reihe = 0; reihe < 3; reihe++) {
      for (let i = 0; i < 4 - reihe; i++) {
        const m = new THREE.Mesh(sg, holz);
        m.rotation.y = Math.PI / 2 + (hash2(reihe, i) - 0.5) * 0.1;
        m.position.set((i - (3 - reihe) / 2) * 0.31, 0.15 + reihe * 0.27, 0);
        this.stapel.add(m);
      }
    }
    const klotz = verbinde([
      verlauf(new THREE.CylinderGeometry(0.3, 0.34, 0.5, 10).translate(0, 0.25, 0), '#4d3d2e', '#6e5a45'),
      faerbe(new THREE.CylinderGeometry(0.29, 0.29, 0.02, 12).translate(0, 0.51, 0), '#c8a879'),
    ]);
    const k = new THREE.Mesh(klotz, holz);
    k.position.set(-0.9, 0, 1.1);
    this.stapel.add(k);
    this.stapel.rotation.y = 0.3;
    this.stelle(this.stapel, STAPEL.x, STAPEL.z, -0.05);
    this.merkeStamm(STAPEL.x, STAPEL.z, 0.9);

    this.baueSaeulen();
  }

  private baueWeckbares(): void {
    const r = this.rnd;
    this.baueMutterbaum();
    this.baueSteg();
    this.baueKlanghoelzer();
    this.baueDickicht();

    // Leuchtpilze: sechs Gruppen am Weg, jede mit eigenem Licht, dazu einzelne Pilze am Wegrand
    this.pilzMat = wachMaterial({ vertexColors: true, immer: 0 });
    const gruppen: [number, number][] = [];
    for (const t of [0.6, 0.69, 0.78, 0.86, 0.94]) {
      const p = aufStrecke(WEG_SUED, t), seite = gruppen.length % 2 ? 1 : -1;
      gruppen.push([p.x + Math.cos(p.dreh) * 1.5 * seite, p.z - Math.sin(p.dreh) * 1.5 * seite]);
    }
    const pn = aufStrecke(WEG_NORD, 0.35);
    gruppen.push([pn.x + Math.cos(pn.dreh) * 1.5, pn.z - Math.sin(pn.dreh) * 1.5]);
    const pilzPlaetze: Platz[] = [];
    gruppen.forEach(([gx, gz], i) => {
      for (let k = 0; k < 7; k++) {
        const w = r() * 6.28, d = Math.sqrt(r()) * 0.5;
        const x = gx + Math.cos(w) * d, z = gz + Math.sin(w) * d;
        pilzPlaetze.push({ x, y: hoehe(x, z) - 0.01, z, s: 0.8 + r() * 1.2, rot: r() * 6.28, neig: (r() - 0.5) * 0.3 });
      }
      const y = hoehe(gx, gz) + 0.22;
      const glanz = this.glanz('#ffb04a', 1.8, 1.2);
      glanz.position.set(gx, y, gz);
      this.scene.add(glanz);
      this.pilzLichter.push(glanz);
      u.uLichter.value[1 + i].set(gx, y + 0.3, gz, 5.5);
    });
    for (let i = 0; i < (this.mobil ? 40 : 80); i++) {
      const weg = r() < 0.75 ? WEG_SUED : WEG_NORD, p = aufStrecke(weg, weg === WEG_SUED ? 0.45 + r() * 0.55 : r());
      const seite = r() < 0.5 ? -1 : 1, d = 1.1 + r() * 0.9;
      const x = p.x + Math.cos(p.dreh) * d * seite, z = p.z - Math.sin(p.dreh) * d * seite;
      if (hohlAbstand(x, z) < 3.4) continue;
      pilzPlaetze.push({ x, y: hoehe(x, z) - 0.01, z, s: 0.6 + r() * 0.8, rot: r() * 6.28 });
    }
    [pilz(1), pilz(2)].forEach((geo, k) => this.setze(geo, this.pilzMat, pilzPlaetze.filter((_, i) => i % 2 === k)));

    // Schwebende Lichter markieren, was noch schläft
    const marke: Record<string, [number, number, number]> = {
      strahlen: [9.6, -3.6, 2.2],
      steg: [-9.6, -11.7, 1.8],
      mutter: [-12.6, -27.4, 2.0],
      stufen: [10.4, -34.0, 1.9],
      klang: [15.8, -9.6, 1.8],
    };
    for (const w of WECKBAR) {
      const s = this.glanz('#fff0cc', 1.6, 1.5);
      s.material.opacity = 0.8;
      const [x, z, dy] = marke[w.id] ?? [w.x, w.z, 1.7];
      s.position.set(x, hoehe(x, z) + dy, z);
      this.scene.add(s);
      this.marken.push({ id: w.id, sprite: s });
    }
  }

  private baueMutterbaum(): void {
    const { x: mx, z: mz } = MUTTER, y0 = hoehe(mx, mz);
    const teile: THREE.BufferGeometry[] = [];
    const H = 13;
    const stamm = new THREE.CylinderGeometry(0.95, 1.55, H, 16, 14).translate(0, H / 2, 0);
    const sp = stamm.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const t = sp.getY(i) / H, w = Math.atan2(sp.getX(i), sp.getZ(i));
      const f = 1 + 1.0 * Math.pow(1 - t, 5) * (0.6 + 0.4 * Math.sin(w * 6 + 1)) + 0.07 * Math.sin(w * 4 + t * 9) + 0.05 * Math.sin(w * 9 - t * 5);
      sp.setXYZ(i, sp.getX(i) * f + Math.sin(t * 2.2) * 0.3, sp.getY(i), sp.getZ(i) * f);
    }
    stamm.computeVertexNormals();
    const holz = verlauf(zittere(stamm, 0.03, 5), '#4a4239', '#857c6e');
    const col = holz.attributes.color, moos = F('#4f7535'), c = new THREE.Color();
    for (let i = 0; i < sp.count; i++) {
      const t = sp.getY(i) / H;
      c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).lerp(moos, (1 - glatt(0.02, 0.22, t)) * 0.8);
      col.setXYZ(i, c.r, c.g, c.b);
    }
    teile.push(holz);
    // Wurzeln laufen über den Boden. Nach Nordosten bleibt eine Lücke: dort ist der Ort der Stille.
    const platz = Math.atan2(ORTE[2].x - mx, ORTE[2].z - mz);
    for (let k = 0; k < 9; k++) {
      let w = (k / 9) * Math.PI * 2 + 0.25;
      const dw = Math.atan2(Math.sin(w - platz), Math.cos(w - platz));
      if (Math.abs(dw) < 0.32) w = platz + Math.sign(dw || 1) * 0.42;
      const lang = 4.2 + hash2(k, 2) * 2.6;
      const punkte: THREE.Vector3[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8, d = 0.9 + t * lang, x = Math.sin(w + Math.sin(t * 3 + k) * 0.12) * d, z = Math.cos(w + Math.sin(t * 3 + k) * 0.12) * d;
        punkte.push(new THREE.Vector3(x, hoehe(mx + x, mz + z) - y0 + misch(1.1, -0.1, Math.pow(t, 0.7)) + Math.sin(t * Math.PI) * 0.18, z));
      }
      const kurveW = new THREE.CatmullRomCurve3(punkte), mitte = new THREE.Vector3();
      const rohr = new THREE.TubeGeometry(kurveW, 20, 0.46, 9);
      const p = rohr.attributes.position;
      // Am Stamm breit und flach, zum Ende hin dünn, bis die Wurzel in der Erde verschwindet
      for (let i = 0; i < p.count; i++) {
        const t = Math.floor(i / 10) / 20;
        kurveW.getPointAt(t, mitte);
        const sc = misch(1, 0.18, Math.pow(t, 0.8)), flach = misch(0.7, 1, t);
        p.setXYZ(i, mitte.x + (p.getX(i) - mitte.x) * sc, mitte.y + (p.getY(i) - mitte.y) * sc * flach, mitte.z + (p.getZ(i) - mitte.z) * sc);
      }
      rohr.computeVertexNormals();
      teile.push(decke(verlauf(rohr, '#463d33', '#6f665a'), '#55803a', 0.68, 0.5));
    }
    // Äste und eine gewaltige Krone
    const hoch = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
    for (let k = 0; k < 6; k++) {
      const w = (k / 6) * Math.PI * 2 + 0.5, richtung = new THREE.Vector3(Math.cos(w), 0.75, Math.sin(w)).normalize();
      const ast = new THREE.CylinderGeometry(0.16, 0.42, 6, 8, 2).translate(0, 3, 0);
      ast.applyQuaternion(q.setFromUnitVectors(hoch, richtung)).translate(0.2, 9.8 + (k % 2) * 1.2, 0);
      teile.push(verlauf(ast, '#564d42', '#7d7366'));
    }
    for (let k = 0; k < 15; k++) {
      const w = (k / 15) * Math.PI * 2 * 2.3, d = k === 14 ? 0 : 3 + (k % 3) * 2;
      const rad = k === 14 ? 4.6 : 3.1 + hash2(k, 9) * 1.4;
      const g = zittere(new THREE.IcosahedronGeometry(rad, 1), rad * 0.12, k + 40);
      g.scale(1, 0.72, 1).translate(Math.cos(w) * d, 14.5 + (k % 4) * 1.6 + (k === 14 ? 4.5 : 0), Math.sin(w) * d);
      teile.push(verlauf(g, '#2a5226', '#8db552'));
    }
    const geo = verbinde(teile);
    const baum = new THREE.Mesh(geo, this.kronenMat);
    baum.position.set(mx, y0 - 0.3, mz);
    baum.castShadow = baum.receiveShadow = true;
    this.scene.add(baum);
    this.hindernisse.push({ x: mx, z: mz, r: 1.9, y0, y1: y0 + 13 });
    // Das Lichtband, das beim Erwachen von der Krone bis in die Wurzeln läuft
    this.mutterBand = bandMaterial(new THREE.Color(1.4, 1.0, 0.45), 1.3);
    const band = new THREE.Mesh(geo, this.mutterBand);
    band.position.copy(baum.position);
    band.renderOrder = 3;
    this.scene.add(band);
    this.mutterOben = y0 + 22;
    this.mutterUnten = y0 - 1;
    this.baeume.push({ x: mx, z: mz, y: y0 - 0.3, s: 1, form: -1, matrix: baum.matrix });
  }

  private baueSteg(): void {
    // Wurzeln heben sich aus dem Hohlweg und bilden einen Steg. Sie liegen nebeneinander und verdrehen sich leicht.
    const teile: THREE.BufferGeometry[] = [];
    const quer = new THREE.Vector3(WS.dz, 0, -WS.dx);
    for (let k = 0; k < 6; k++) {
      const versatz = (k / 5 - 0.5) * 1.5;
      const punkte: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10, s = -0.9 + t * (WS.L + 1.8);
        const wind = Math.sin(t * Math.PI * 2 + k) * 0.12;
        const tief = s < 0 || s > WS.L ? 0.5 : 0;
        punkte.push(
          new THREE.Vector3(WS.ax + WS.dx * s, stegY(klemme(s, 0, WS.L)) - 0.18 - tief - Math.abs(versatz) * 0.12, WS.az + WS.dz * s).addScaledVector(quer, versatz + wind),
        );
      }
      const dick = 0.2 + hash2(k, 7) * 0.08;
      teile.push(decke(verlauf(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte), 30, dick, 7), '#4f453b', '#7a6e5f'), '#5d8a3a', 0.85, 0.5));
    }
    // Darunter zwei starke Bögen, die in den Grund des Hohlwegs reichen
    for (const seite of [-1, 1]) {
      const punkte: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10, s = t * WS.L, y = stegY(s) - 0.45 - Math.sin(t * Math.PI) * 1.6;
        punkte.push(new THREE.Vector3(WS.ax + WS.dx * s, y, WS.az + WS.dz * s).addScaledVector(quer, seite * 0.85));
      }
      teile.push(verlauf(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte), 24, 0.28, 7), '#463d34', '#6a6052'));
    }
    const mesh = new THREE.Mesh(verbinde(teile), wachMaterial({ vertexColors: true }));
    mesh.castShadow = mesh.receiveShadow = true;
    // Die Gruppe liegt am Südrand, damit die Wurzeln aus der Tiefe nach oben wachsen
    const ym = (WS.yA + WS.yB) / 2;
    mesh.position.y = -ym;
    this.steg.add(mesh);
    this.steg.position.y = ym;
    this.steg.visible = false;
    this.scene.add(this.steg);
    this.klickbar.push(this.steg);

    // Wurzelstümpfe an beiden Rändern verraten, wo der Steg entstehen wird
    const stumpf = wachMaterial({ vertexColors: true });
    for (const [x, z, w] of [[WS.ax, WS.az, 0], [WS.bx, WS.bz, Math.PI]] as const) {
      for (const seite of [-1, 1]) {
        const g = decke(verlauf(new THREE.ConeGeometry(0.24, 0.9, 7).rotateX(Math.PI / 2 - 0.5).translate(0, 0.15, 0.25), '#4f453b', '#7a6e5f'), '#5d8a3a', 0.7, 0.5);
        const m = new THREE.Mesh(g, stumpf);
        m.rotation.y = Math.atan2(WS.dx, WS.dz) + w;
        this.stelle(m, x + quer.x * seite * 0.7, z + quer.z * seite * 0.7, -0.1);
      }
    }
  }

  private baueKlanghoelzer(): void {
    // Ein Baum mit einem langen, waagrechten Ast. Daran hängen fünf Hölzer an Schnüren.
    const { x: kx, z: kz } = KLANGBAUM, y0 = hoehe(kx, kz);
    const f = this.formen[1];
    const baum = new THREE.Mesh(f.geo, this.kronenMat);
    baum.position.set(kx, y0 - 0.2, kz);
    baum.rotation.y = 0.6;
    baum.castShadow = baum.receiveShadow = true;
    this.scene.add(baum);
    this.hindernisse.push({ x: kx, z: kz, r: 0.5, y0, y1: y0 + f.stamm });
    this.baeume.push({ x: kx, z: kz, y: y0 - 0.2, s: 1, form: 1, matrix: baum.matrix });
    const ende = new THREE.Vector3(14.2, 0, -10.2);
    ende.y = hoehe(ende.x, ende.z) + 4.0;
    const start = new THREE.Vector3(kx, y0 + 4.6, kz);
    const mitte = start.clone().lerp(ende, 0.5).add(new THREE.Vector3(0, 0.35, 0));
    const ast = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(start, mitte, ende), 16, 0.13, 7);
    const astMesh = new THREE.Mesh(verlauf(ast, '#5a5249', '#7d7468'), wachMaterial({ vertexColors: true }));
    astMesh.castShadow = true;
    this.scene.add(astMesh);
    this.klangMat = wachMaterial({ vertexColors: true });
    const kurveAst = new THREE.QuadraticBezierCurve3(start, mitte, ende);
    for (let i = 0; i < 5; i++) {
      const p = kurveAst.getPoint(0.42 + i * 0.13);
      const schnur = 0.7 + hash2(i, 1) * 0.6, lang = 0.5 + hash2(i, 2) * 0.35;
      const g = new THREE.Group();
      g.position.set(p.x, p.y - 0.1, p.z);
      g.add(
        new THREE.Mesh(
          verbinde([
            faerbe(new THREE.CylinderGeometry(0.008, 0.008, schnur, 4).translate(0, -schnur / 2, 0), '#d9c9a0'),
            verlauf(new THREE.CylinderGeometry(0.045, 0.05, lang, 8).translate(0, -schnur - lang / 2, 0), '#9a6e3c', '#d6a35a'),
            faerbe(new THREE.TorusGeometry(0.05, 0.01, 4, 10).rotateX(Math.PI / 2).translate(0, -schnur - 0.03, 0), '#6b4a32'),
          ]),
          this.klangMat,
        ),
      );
      this.scene.add(g);
      this.klanghoelzer.push({ g, p: i * 1.7, f: 0.9 + hash2(i, 3) * 0.5 });
    }
  }

  private baueDickicht(): void {
    // Dornengestrüpp versperrt den Aufstieg, bis der Weg geweckt ist
    const r = this.rnd;
    const teile: THREE.BufferGeometry[] = [decke(verlauf(zittere(new THREE.IcosahedronGeometry(1, 1), 0.16, 21).scale(1, 0.75, 1), '#2f4a26', '#5c7c3a'), '#7a9246', 0.75, 0.4)];
    for (let k = 0; k < 9; k++) {
      const w = (k / 9) * Math.PI * 2, d = 0.85;
      const zweig = new THREE.ConeGeometry(0.03, 0.9, 4).translate(0, 0.45, 0);
      zweig.rotateZ(-0.9 - hash2(k, 1) * 0.5).rotateY(w).translate(Math.cos(w) * d * 0.5, 0.2, Math.sin(w) * d * 0.5);
      teile.push(faerbe(zweig, '#4a3a2c'));
    }
    const geo = verbinde(teile);
    for (let i = 0; i < 18; i++) {
      const t = r(), p = aufStrecke(AUF, t * 0.4), seite = (r() * 2 - 1) * 1.6;
      const x = p.x + Math.cos(p.dreh) * seite, z = p.z - Math.sin(p.dreh) * seite;
      const s = 0.8 + r() * 0.7;
      this.dickichtTeile.push({ x, y: hoehe(x, z) + 0.1, z, s, rot: r() * 6.28, ax: Math.cos(p.dreh) * Math.sign(seite || 1), az: -Math.sin(p.dreh) * Math.sign(seite || 1) });
    }
    this.dickicht = new THREE.InstancedMesh(geo, wachMaterial({ vertexColors: true, kantig: true }), this.dickichtTeile.length);
    this.dickicht.castShadow = this.dickicht.receiveShadow = true;
    this.scene.add(this.dickicht);
    this.stelleDickicht(0);

    // Die Stufen: Äste aus dem Bündel des Holzsammlers, quer zum Weg
    const holz = wachMaterial({ vertexColors: true, immer: 1 });
    const sg = scheit(0.14, 1.7);
    for (let i = 0; i < AUF_N; i++) {
      const p = aufStrecke(AUF, (i + 0.5) / AUF_N);
      const m = new THREE.Mesh(sg, holz);
      m.position.set(p.x, hoehe(p.x, p.z) + 0.1, p.z);
      m.rotation.y = p.dreh + (hash2(i, 5) - 0.5) * 0.12;
      m.castShadow = m.receiveShadow = true;
      m.visible = false;
      this.scene.add(m);
      this.tritte.push(m);
      this.trittZeit.push(3.0 + (i * 5.0) / AUF_N);
    }
  }

  /** Das Dickicht öffnet sich: Die Büsche weichen zur Seite und werden kleiner. */
  private stelleDickicht(offen: number): void {
    if (Math.abs(offen - this.dickichtStand) < 0.002) return;
    this.dickichtStand = offen;
    const e = glatt(0, 1, offen);
    this.dickichtTeile.forEach((d, i) => {
      this.hilfQ.setFromEuler(new THREE.Euler(0, d.rot + e * 0.6, 0));
      const s = d.s * misch(1, 0.45, e);
      this.hilfM.compose(this.hilfV.set(d.x + d.ax * e * 1.8, d.y - e * 0.35, d.z + d.az * e * 1.8), this.hilfQ, this.hilfS.set(s, s, s));
      this.dickicht.setMatrixAt(i, this.hilfM);
    });
    this.dickicht.instanceMatrix.needsUpdate = true;
  }

  private baueAnleger(): void {
    const teile: THREE.BufferGeometry[] = [];
    const mx = (ANLEGER.x0 + ANLEGER.x1) / 2, breit = ANLEGER.x1 - ANLEGER.x0;
    let i = 0;
    for (let z = ANLEGER.z0 + 0.17; z < ANLEGER.z1 - 0.1; z += 0.375, i++) {
      const g = new THREE.BoxGeometry(breit + (hash2(i, 1) - 0.5) * 0.14, 0.07, 0.335);
      g.rotateY((hash2(i, 2) - 0.5) * 0.05).translate(mx + (hash2(i, 4) - 0.5) * 0.06, ANLEGER.y - 0.035, z);
      teile.push(faerbe(g, F('#9a7b5a').multiplyScalar(0.8 + hash2(i, 3) * 0.36)));
    }
    for (const x of [ANLEGER.x0 + 0.22, ANLEGER.x1 - 0.22]) {
      teile.push(faerbe(new THREE.BoxGeometry(0.12, 0.14, ANLEGER.z1 - ANLEGER.z0).translate(x, ANLEGER.y - 0.14, (ANLEGER.z0 + ANLEGER.z1) / 2), '#5f4a37'));
    }
    [37.6, 39.7, 41.8, 44.4].forEach((z, k) => {
      for (const x of [ANLEGER.x0 + 0.02, ANLEGER.x1 - 0.02]) {
        const oben = ANLEGER.y + (k === 3 ? 0.55 : k === 2 && x > mx ? 0.5 : 0.04);
        teile.push(verlauf(new THREE.CylinderGeometry(0.085, 0.1, oben + 2.6, 7).translate(x, (oben - 2.6) / 2, z), '#3d3128', '#7d654c'));
      }
    });
    const steg = new THREE.Mesh(verbinde(teile), wachMaterial({ vertexColors: true }));
    steg.castShadow = steg.receiveShadow = true;
    this.scene.add(steg);
    this.klickbar.push(steg);

    // Die Fähre liegt am Steg. Ihre Laterne brennt: Sie ist schon im Nebeltal erwacht.
    this.boot = baueBoot(this.schein);
    this.boot.gruppe.position.set(BOOT_ORT[0], WASSER_Y, BOOT_ORT[1]);
    this.scene.add(this.boot.gruppe);
    const be = eigen(this.boot.lampe);
    be.uImmer.value = 1;
    be.uLeuchten.value = 4.5;
    this.boot.schein.material.opacity = 0.5;

    this.faehrfrau = baueFaehrfrau();
    this.faehrfrau.gruppe.position.set(FRAU_ORT[0], hoehe(FRAU_ORT[0], FRAU_ORT[1]), FRAU_ORT[1]);
    this.faehrfrau.gruppe.rotation.y = 2.6;
    this.scene.add(this.faehrfrau.gruppe);

    this.sammler = baueHolzsammler();
    this.scene.add(this.sammler.gruppe);
    this.stelleSammler(SAMMLER_ORT, -1.9);
  }

  private stelleSammler(p: number[], dreh: number): void {
    this.sammler.gruppe.position.set(p[0], this.bodenHoehe(p[0], p[1]), p[1]);
    this.sammler.gruppe.rotation.y = dreh;
    this.sammlerBlick = dreh;
  }

  private baueFerne(): void {
    const r = this.rnd;
    // Die Bucht und dahinter das Nebeltal
    const geo = new THREE.PlaneGeometry(2, 2, this.mobil ? 80 : 120, this.mobil ? 70 : 100).rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, farben = new Float32Array(pos.count * 3), c = this.farbe;
    const wald = F('#2a4630'), waldHell = F('#3e6040'), gras = F('#5f8f45'), grasHell = F('#88aa50'), fels = F('#9a958c');
    for (let i = 0; i < pos.count; i++) {
      const a = pos.getX(i), b = (pos.getZ(i) + 1) / 2;
      const x = 320 * (0.45 * a + 0.55 * a * a * a), z = 44 + 300 * (0.5 * b + 0.5 * b * b);
      const h = fernHoehe(x, z);
      pos.setXYZ(i, x, h, z);
      c.copy(wald).lerp(waldHell, rausch(x * 0.05, z * 0.05));
      const nx = x - TAL.x, nz = z - TAL.z;
      const tal = (1 - glatt(14, 30, Math.max(Math.abs(nx), nz - 24))) * glatt(110, 126, z);
      c.lerp(gras, tal).lerp(grasHell, tal * rausch(x * 0.09, z * 0.09) * 0.6);
      c.lerp(fels, glatt(34, 56, h + rausch(x * 0.1, z * 0.1) * 8) * 0.7);
      c.lerp(SAND, 1 - glatt(WASSER_Y + 0.1, WASSER_Y + 0.9, h));
      c.lerp(SEEGRUND, 1 - glatt(WASSER_Y - 0.8, WASSER_Y, h));
      farben.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(farben, 3));
    geo.computeVertexNormals();
    this.scene.add(new THREE.Mesh(geo, wachMaterial({ vertexColors: true, immer: 1, nebel: 0.6 })));

    // Bäume an den Hügeln der Bucht und an den Hängen des Nebeltals
    const fernWald = wachMaterial({ vertexColors: true, kantig: true, immer: 1, nebel: 0.6 });
    [nadelbaum(3, 0.9), nadelbaum(4, 0.7)].forEach((g) => {
      this.setze(g, fernWald, this.sammle(this.mobil ? 260 : 480, () => {
        const x = (r() * 2 - 1) * 150, z = 42 + r() * 170;
        const h = fernHoehe(x, z);
        if (h < WASSER_Y + 0.8 || h > 60) return null;
        const nx = x - TAL.x, nz = z - TAL.z;
        // Im Nebeltal stehen sie nur an den Hängen
        if (z > 112 && Math.abs(nx) < 15 + r() * 8 && nz < 24) return null;
        const t = 0.6 + r() * 0.45;
        return { x, y: h - 0.3, z, s: 1.6 + r() * 1.2, sy: 1.8 + r() * 1.5, rot: r() * 6.28, farbe: new THREE.Color(t, t, t * (0.9 + r() * 0.2)) };
      })).receiveShadow = false;
    });
    // Am eigenen Ufer schliesst der Wald zu beiden Seiten an die Bucht an
    const f = this.formen[0];
    this.setze(f.geo, wachMaterial({ vertexColors: true, kantig: true, nebel: 0.8 }), this.sammle(this.mobil ? 50 : 90, () => {
      const x = (r() < 0.5 ? -1 : 1) * (30 + r() * 70), z = 30 + r() * 40;
      const h = hoehe(x, z);
      if (h < WASSER_Y + 0.8) return null;
      return { x, y: h - 0.3, z, s: 0.9 + r() * 0.4, rot: r() * 6.28 };
    }), true);

    this.baueBerge(TAL.x, TAL.z);
  }

  private baueLuft(): void {
    const r = this.rnd;
    this.staub = this.punkte(this.mobil ? 160 : 320, () => {
      const x = (r() * 2 - 1) * 26, z = -32 + r() * 66;
      return [x, hoehe(x, z) + 0.5 + r() * 6, z];
    }, new THREE.Color(1.0, 0.92, 0.7), 0.07);

    // Lichtbahnen: Kegel entlang der Sonnenrichtung, die meisten über der Lichtung
    this.strahlMat = eigenMaterial({
      uniforms: { uKraft: { value: 0 } },
      vertexShader: STRAHL_VS,
      fragmentShader: STRAHL_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const bahn = new THREE.CylinderGeometry(1.5, 0.75, 28, 18, 1, true).translate(0, 14, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), u.uSonne.value);
    const orte: [number, number, number][] = [];
    for (let i = 0; i < 12; i++) {
      const w = r() * 6.28, d = i < 8 ? Math.sqrt(r()) * 7.5 : 8 + r() * 6;
      const x = LICHTUNG.x + Math.cos(w) * d, z = LICHTUNG.z + Math.sin(w) * d;
      const m = new THREE.Mesh(bahn, this.strahlMat);
      m.quaternion.copy(q);
      m.scale.setScalar(0.6 + r() * 0.7);
      m.position.set(x, hoehe(x, z) - 0.3, z);
      m.renderOrder = 4;
      this.scene.add(m);
      orte.push([x, hoehe(x, z), z]);
    }
    const sonne = u.uSonne.value;
    this.strahlStaub = this.punkte(this.mobil ? 120 : 220, () => {
      const [x, y, z] = orte[Math.floor(r() * orte.length)], t = r() * 9;
      return [x + sonne.x * t + (r() - 0.5) * 1.2, y + sonne.y * t + 0.3, z + sonne.z * t + (r() - 0.5) * 1.2];
    }, new THREE.Color(1.6, 1.25, 0.6), 0.08, 0.5);

    // Goldene Sporen um den Mutterbaum
    this.sporen = this.punkte(90, () => {
      const w = r() * 6.28, d = 1.5 + Math.sqrt(r()) * 6;
      const x = MUTTER.x + Math.cos(w) * d, z = MUTTER.z + Math.sin(w) * d;
      return [x, hoehe(x, z) + 0.4 + r() * 6, z];
    }, new THREE.Color(2.2, 1.6, 0.6), 0.09, 0.9);

    // Nebelschwaden über dem schlafenden Wald
    this.baueSchwaden(this.mobil ? 18 : 30, () => [(r() * 2 - 1) * 26, -32 + r() * 66]);

    // Kleine Vögel fliegen zwischen den Stämmen
    const fluegel = new THREE.BufferGeometry();
    fluegel.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.06, 0, 0, 0.06, 0.16, 0.03, -0.01, 0, 0, 0.06, 0.16, 0.03, 0.05, 0.16, 0.03, -0.01, 0.16, 0.03, -0.01, 0.16, 0.03, 0.05, 0.3, 0, 0.07], 3));
    fluegel.computeVertexNormals();
    const rumpf = verbinde([kugel(0.06, '#8a6446', 1, 0.9, 1.6), kugel(0.045, '#e09a52', 1, 1, 1).translate(0, -0.012, -0.05), kugel(0.04, '#6e4f38').translate(0, 0.03, -0.09)]);
    const fm = wachMaterial({ farbe: '#7a5a40', immer: 1, side: THREE.DoubleSide, normalOben: true });
    const rm = wachMaterial({ vertexColors: true, immer: 1 });
    const vo = WECKBAR.find((w) => w.id === 'voegel')!;
    for (let i = 0; i < (this.mobil ? 6 : 10); i++) {
      const g = new THREE.Group();
      const l = new THREE.Mesh(fluegel, fm), re = new THREE.Mesh(fluegel, fm);
      re.scale.x = -1;
      g.add(l, re, new THREE.Mesh(rumpf, rm));
      g.visible = false;
      this.scene.add(g);
      this.voegel.push({ g, r: 2.5 + r() * 5, h: 2.2 + r() * 4.5, p: r() * 6.28, v: 0.45 + r() * 0.4, x: vo.x + (r() - 0.5) * 10, z: vo.z + (r() - 0.5) * 10 });
    }

    // Blätter, die aus dem erwachten Dach herabsegeln
    const kr = WECKBAR.find((w) => w.id === 'kronen')!;
    const blatt = new THREE.PlaneGeometry(0.13, 0.09);
    this.blaetter = new THREE.InstancedMesh(blatt, wachMaterial({ farbe: '#9ec25a', immer: 1, side: THREE.DoubleSide }), this.mobil ? 40 : 70);
    this.blaetter.frustumCulled = false;
    for (let i = 0; i < this.blaetter.count; i++) {
      this.blattDaten.push({ x: kr.x + (r() * 2 - 1) * 13, z: kr.z + (r() * 2 - 1) * 11, p: r(), v: 0.6 + r() * 0.5 });
      this.blaetter.setColorAt(i, new THREE.Color().setHSL(0.18 + r() * 0.1, 0.6, 0.45 + r() * 0.2));
    }
    this.blaetter.visible = false;
    this.scene.add(this.blaetter);

    // Leuchtende Fussspuren im erwachten Moos
    const spur = new THREE.PlaneGeometry(0.2, 0.32).rotateX(-Math.PI / 2);
    this.spuren = new THREE.InstancedMesh(
      spur,
      new THREE.MeshBasicMaterial({ map: this.schein, color: new THREE.Color(0.75, 1.3, 0.55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
      32,
    );
    this.spuren.frustumCulled = false;
    for (let i = 0; i < 32; i++) {
      this.spurZeit.push(-99);
      this.spuren.setMatrixAt(i, this.hilfM.makeScale(0.001, 0.001, 0.001));
      this.spuren.setColorAt(i, new THREE.Color(0, 0, 0));
    }
    this.scene.add(this.spuren);
  }

  private baueKoerperLicht(): void {
    // Das Lichtband für die Körperreise: läuft durch den nächsten grossen Baum und um die sitzende Figur
    this.koerperMat = bandMaterial(new THREE.Color(1.3, 0.95, 0.5), 0.8);
    this.koerperBand = new THREE.Mesh(this.formen[0].geo, this.koerperMat);
    this.koerperBand.matrixAutoUpdate = false;
    this.koerperBand.visible = false;
    this.koerperBand.renderOrder = 3;
    this.scene.add(this.koerperBand);
    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.035, 6, 48).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.1, 0.55), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.ringGlanz = this.glanz('#ffd08a', 1.6, 1);
    this.scene.add(this.ring, this.ringGlanz);
  }

  // ---------- Zustand ----------

  setzeGeweckt(id: string, sofort = false): void {
    const vorher = this.wachZiel[id];
    super.setzeGeweckt(id, sofort);
    // Beim Erwachen läuft ein Licht durch den Mutterbaum
    if (id === 'mutter' && !vorher) this.mutterT = sofort ? 99 : 0;
  }

  /**
   * Der Holzsammler nach n Gesprächen: Das Bündel wird kleiner, er richtet sich auf.
   * Nach dem letzten Gespräch geht er zum Fuss des Hangs (weich = er geht hin, sonst steht er schon dort).
   * Nach dem Abschluss steht er ohne Bündel an der Lichtung, und die Stufen liegen.
   */
  setzeSammler(n: number, fertig: boolean, weich = false): void {
    const s = this.sammler;
    const k = Math.min(n, 4);
    s.buendel = fertig ? 0 : [1, 0.84, 0.64, 0.48, 0.48][k];
    s.aufrecht = fertig ? 1 : [0, 0.22, 0.45, 0.65, 0.65][k];
    this.sammlerWeg = null;
    this.sammlerGeht = false;
    if (fertig) {
      this.stelleSammler(SAMMLER_LICHTUNG, -2.2);
      this.legeStufen(AUF_N);
    } else if (n >= 4 && weich) {
      const p = s.gruppe.position;
      this.sammlerWeg = [[p.x, p.z], [4.0, 6], [4.1, 1.2], [3.2, -3.4], [0.6, -7.0], [-3.2, -9.2], [-7.0, -9.9], [WS.ax, WS.az], [WS.bx, WS.bz], [-11.0, -21.6], [-10.0, -24.8], [-6.6, -27.6], [-1.0, -29.6], [4.6, -31.0], [8.8, -32.0], SAMMLER_FUSS];
      this.sammlerS = 0;
    } else if (n >= 4) this.stelleSammler(SAMMLER_FUSS, -2.4);
    else this.stelleSammler(SAMMLER_ORT, -1.9);
    if (!weich) s.springe();
  }

  private legeStufen(n: number): void {
    this.gelegt = n;
    this.tritte.forEach((t, i) => {
      t.visible = i < n;
      const p = aufStrecke(AUF, (i + 0.5) / AUF_N);
      t.position.y = hoehe(p.x, p.z) + 0.1;
      t.scale.setScalar(1);
    });
  }

  /** Beginn des Abschlusses: Der Holzsammler steht am Fuss des Hangs bereit. */
  starteAufstieg(): void {
    this.sammlerWeg = null;
    this.sammlerGeht = false;
    this.stelleSammler(SAMMLER_FUSS, Math.PI);
    this.gelegt = 0;
    for (const t of this.tritte) t.visible = false;
  }

  /** Ablauf des Aufstiegs: Bündel absetzen, Stufen legen, gemeinsam hinaufsteigen */
  taktAufstieg(t: number, klang: Klang): void {
    const s = this.sammler, g = s.gruppe;
    s.buendel = misch(0.48, 0, glatt(0.8, 3.0, t));
    s.aufrecht = misch(0.65, 1, glatt(1, 4, t));
    // Die Stufen fallen eine nach der anderen an ihren Platz
    this.tritte.forEach((m, i) => {
      const t0 = this.trittZeit[i], e = glatt(t0, t0 + 0.45, t);
      const p = aufStrecke(AUF, (i + 0.5) / AUF_N);
      m.visible = t > t0;
      m.position.y = hoehe(p.x, p.z) + 0.1 + (1 - e) * 0.7;
      m.scale.setScalar(Math.max(0.001, glatt(t0, t0 + 0.2, t)));
      if (t > t0 + 0.4 && this.gelegt <= i) {
        this.gelegt = i + 1;
        klang.holzton(i % 5 + (i >= 10 ? 5 : 0), 0.8);
      }
    });
    // Danach geht er voraus, etwas seitlich, damit beide Platz haben
    const los = 8.4, oben = 16.8;
    if (t < los) {
      this.sammlerGeht = false;
      g.rotation.y = dreheZu(g.rotation.y, t < 3.2 ? Math.PI * 0.85 : Math.PI, 0.05);
      return;
    }
    const k = klemme((t - los) / (oben - los), 0, 1);
    const weg = [SAMMLER_FUSS, ...AUF.slice(2), [OBEN[0] + 1.2, OBEN[1] + 0.2]];
    const p = aufStrecke(weg, k * (2 - k) * 0.5 + k * 0.5);
    g.position.set(p.x, this.bodenHoehe(p.x, p.z), p.z);
    this.sammlerGeht = k < 1;
    if (this.sammlerGeht) {
      g.rotation.y = dreheZu(g.rotation.y, p.dreh, 0.15);
      this.sammlerSchritt += 0.11;
    } else g.rotation.y = dreheZu(g.rotation.y, 0.25, 0.03);
  }

  private stelleSpur(i: number, x: number, z: number, dreh: number, kraft: number): void {
    this.hilfQ.setFromEuler(new THREE.Euler(0, dreh, 0));
    this.hilfM.compose(this.hilfV.set(x, hoehe(x, z) + 0.035, z), this.hilfQ, this.hilfS.set(1, 1, 1));
    this.spuren.setMatrixAt(i, this.hilfM);
    this.spuren.setColorAt(i, this.farbe.setScalar(kraft));
  }

  fussspur(x: number, z: number, dreh: number): void {
    if ((this.wach.moos ?? 0) < 0.5 || this.plattform(x, z) > hoehe(x, z)) return;
    if (Math.hypot(x - this.letzteSpur[0], z - this.letzteSpur[1]) < 0.5) return;
    this.letzteSpur = [x, z];
    this.spurSeite *= -1;
    const i = this.spurNr++ % this.spurZeit.length;
    this.spurZeit[i] = this.zeit;
    this.stelleSpur(i, x + Math.cos(dreh) * 0.11 * this.spurSeite, z - Math.sin(dreh) * 0.11 * this.spurSeite, dreh, 1);
    this.spuren.instanceMatrix.needsUpdate = true;
  }

  koerperLicht(t: number, ort: THREE.Vector3, dt: number): void {
    const an = t >= 0;
    this.koerperKraft += ((an ? 1 : 0) - this.koerperKraft) * Math.min(1, dt * (an ? 0.8 : 1.5));
    if (an && ort.distanceToSquared(this.koerperOrt) > 1) {
      // Der nächste grosse Baum, höchstens zwölf Meter entfernt
      this.koerperOrt.copy(ort);
      let best: Baum | null = null, bd = 12;
      for (const b of this.baeume) {
        const d = Math.hypot(b.x - ort.x, b.z - ort.z);
        if (d < bd) {
          bd = d;
          best = b;
        }
      }
      this.koerperBaum = null;
      if (best && best.form >= 0) {
        this.koerperBand.geometry = this.formen[best.form].geo;
        this.koerperBand.matrix.copy(best.matrix);
        this.koerperBaum = { oben: best.y + this.formen[best.form].krone * best.s, unten: best.y - 0.5, mutter: false };
      } else if (best) this.koerperBaum = { oben: this.mutterOben, unten: this.mutterUnten, mutter: true };
    }
    const k = this.koerperKraft, b = this.koerperBaum;
    this.koerperBand.visible = k > 0.01 && !!b && !b.mutter;
    if (b) {
      const y = misch(b.oben, b.unten, klemme(t, 0, 1));
      if (b.mutter) {
        // Im Mutterbaum läuft dasselbe Band, das beim Erwachen durch ihn gegangen ist
        if (k > 0.01) {
          this.mutterBand.uniforms.uBand.value = y;
          this.mutterBand.uniforms.uKraft.value = 0.75 * k;
        }
      } else {
        this.koerperMat.uniforms.uBand.value = y;
        this.koerperMat.uniforms.uKraft.value = 0.6 * k;
      }
    }
    // Ein Ring aus Licht wandert vom Scheitel bis zu den Füssen der sitzenden Figur
    const rm = this.ring.material as THREE.MeshBasicMaterial;
    rm.opacity = 0.75 * k;
    this.ringGlanz.material.opacity = 0.35 * k;
    this.ring.visible = this.ringGlanz.visible = k > 0.01;
    if (k > 0.01) {
      const tt = klemme(t < 0 ? 1 : t, 0, 1), y = ort.y + misch(1.2, 0.06, tt);
      this.ring.position.set(ort.x, y, ort.z);
      this.ring.scale.setScalar(misch(0.24, 0.5, glatt(0, 0.6, tt)));
      this.ringGlanz.position.set(ort.x, y, ort.z);
    }
  }

  // ---------- In jedem Bild ----------

  taktFiguren(dt: number, zeit: number, px: number, pz: number, frei: boolean, _geht: boolean, _stakt: boolean): void {
    const b = this.boot.gruppe, f = this.faehrfrau.gruppe, g = this.sammler.gruppe;
    b.position.y = WASSER_Y + Math.sin(zeit * 0.9) * 0.02;
    b.rotation.z = Math.sin(zeit * 0.7) * 0.012;
    if (frei) {
      const dx = px - f.position.x, dz = pz - f.position.z;
      if (Math.hypot(dx, dz) < 9) f.rotation.y = dreheZu(f.rotation.y, Math.atan2(dx, dz), dt * 2.5);
    }
    // Der Holzsammler geht seinen Weg oder schaut der Wanderfigur nach
    if (this.sammlerWeg) {
      const weg = this.sammlerWeg, ganz = laenge(weg);
      this.sammlerS += dt * 1.35;
      const p = aufStrecke(weg, this.sammlerS / ganz);
      g.position.set(p.x, this.bodenHoehe(p.x, p.z), p.z);
      g.rotation.y = dreheZu(g.rotation.y, p.dreh, dt * 5);
      this.sammlerGeht = true;
      this.sammlerSchritt += dt * 7.5;
      if (this.sammlerS >= ganz) {
        this.sammlerWeg = null;
        this.sammlerGeht = false;
        this.sammlerBlick = -2.4;
      }
    } else if (frei) {
      const dx = px - g.position.x, dz = pz - g.position.z;
      const ziel = Math.hypot(dx, dz) < 8 ? Math.atan2(dx, dz) : this.sammlerBlick;
      g.rotation.y = dreheZu(g.rotation.y, ziel, dt * 2);
    }
    if (this.sammlerGeht && !this.sammlerWeg) this.sammlerSchritt += dt * 7.5;
    this.faehrfrau.takt(dt, zeit, false, false);
    this.sammler.takt(dt, zeit, this.sammlerGeht, this.sammlerSchritt);
  }

  protected taktEigen(dt: number, zeit: number, g: number): void {
    this.zeit = zeit;
    const w = this.wach;
    const weich = (x: number) => x * x * (3 - 2 * x);

    // Blätterdach: Es wiegt sich erst, wenn es erwacht ist. Dann segeln Blätter herab.
    eigen(this.kronenMat).uWind.value = 0.0015 + 0.0085 * w.kronen;
    this.blaetter.visible = w.kronen > 0.3;
    if (this.blaetter.visible) {
      this.blattDaten.forEach((b, i) => {
        const t = (zeit * 0.05 * b.v + b.p) % 1;
        const y = hoehe(b.x, b.z) + misch(13, 0.05, t);
        const x = b.x + Math.sin(zeit * 0.9 * b.v + i) * 0.8 + t * 2.5, z = b.z + Math.cos(zeit * 0.7 * b.v + i * 2) * 0.6;
        this.hilfQ.setFromEuler(new THREE.Euler(zeit * 2.1 * b.v + i, zeit * 1.3 + i, zeit * 1.7 * b.v));
        const s = (t < 0.97 ? 1 : 0.001) * w.kronen;
        this.hilfM.compose(this.hilfV.set(x, y, z), this.hilfQ, this.hilfS.set(s, s, s));
        this.blaetter.setMatrixAt(i, this.hilfM);
      });
      this.blaetter.instanceMatrix.needsUpdate = true;
    }

    // Lichtbahnen und der Staub darin
    this.strahlMat.uniforms.uKraft.value = weich(w.strahlen) * 0.2;
    (this.strahlStaub.material as THREE.ShaderMaterial).uniforms.uAlpha.value = w.strahlen * 0.9;
    (this.staub.material as THREE.ShaderMaterial).uniforms.uAlpha.value = 0.2 + 0.4 * g;

    // Farne rollen sich in drei Wellen auf
    this.farnMat.forEach((m, k) => (eigen(m).uWachsen.value = Math.max(0.001, weich(glatt(k * 0.18, k * 0.18 + 0.64, w.farn)))));

    // Leuchtpilze und ihre Lichter
    const pe = eigen(this.pilzMat);
    pe.uImmer.value = w.pilze;
    pe.uLeuchten.value = w.pilze * (1.5 + Math.sin(zeit * 1.3) * 0.15);
    this.pilzLichter.forEach((s, i) => {
      const a = glatt(i * 0.1, i * 0.1 + 0.45, w.pilze), puls = 1 + Math.sin(zeit * 1.1 + i * 1.9) * 0.12;
      s.material.opacity = a * 0.42 * puls;
      u.uLichtFarben.value[1 + i].setRGB(1.25 * a * puls, 0.7 * a * puls, 0.26 * a * puls);
    });

    // Der Wurzelsteg wächst aus der Tiefe herauf
    const st = weich(Math.min(1, w.steg * 1.25));
    this.steg.visible = st > 0.002;
    this.steg.position.y = (WS.yA + WS.yB) / 2 - (1 - st) * 3.2;
    this.steg.scale.set(1, Math.max(0.001, st), 1);

    // Der Mutterbaum: ein Licht läuft von der Krone bis in die Wurzeln, danach atmet er in langen Abständen
    const mb = this.mutterBand.uniforms;
    if (this.mutterT >= 0) {
      this.mutterT += dt;
      const t = this.mutterT;
      if (t < 8) {
        mb.uBand.value = misch(this.mutterOben, this.mutterUnten, glatt(0, 7, t));
        mb.uKraft.value = glatt(0, 0.8, t) * (1 - glatt(7, 8, t)) * 1.3;
      } else {
        const p = ((t - 8) % 16) / 16;
        mb.uBand.value = misch(this.mutterOben, this.mutterUnten, glatt(0, 0.6, p));
        mb.uKraft.value = 0.3 * Math.sin(Math.PI * klemme(p / 0.6, 0, 1));
      }
      mb.uSchimmer.value = 0.04 * w.mutter;
    }
    (this.sporen.material as THREE.ShaderMaterial).uniforms.uAlpha.value = w.mutter * 0.85;

    // Die Klanghölzer schwingen, sobald sie erwacht sind
    const ke = eigen(this.klangMat);
    ke.uLeuchten.value = w.klang * 0.12;
    this.klanghoelzer.forEach((k) => {
      const a = 0.015 + 0.16 * w.klang;
      k.g.rotation.set(Math.sin(zeit * k.f + k.p) * a, 0, Math.sin(zeit * k.f * 0.73 + k.p * 1.3) * a * 0.7);
    });

    // Das Dickicht öffnet sich
    this.stelleDickicht(w.stufen);

    // Vögel zwischen den Stämmen
    this.voegel.forEach((v, i) => {
      v.g.visible = w.voegel > 0.5;
      if (!v.g.visible) return;
      const a = zeit * v.v + v.p;
      const x = v.x + Math.cos(a) * v.r, z = v.z + Math.sin(a * 1.3) * v.r * 0.7;
      v.g.position.set(x, hoehe(x, z) + v.h + Math.sin(a * 2.1) * 0.6, z);
      v.g.rotation.y = Math.atan2(-Math.sin(a) * v.r, Math.cos(a * 1.3) * v.r * 0.91) + Math.PI;
      const schlag = Math.sin(zeit * 14 + i) * 0.8;
      v.g.children[0].rotation.z = schlag;
      v.g.children[1].rotation.z = -schlag;
    });

    // Fussspuren verblassen
    let neu = false;
    this.spurZeit.forEach((t0, i) => {
      const alt = zeit - t0;
      if (alt < 0 || alt > 4.2) return;
      const p = this.hilfV, m = this.hilfM;
      this.spuren.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      this.spuren.setColorAt(i, this.farbe.setScalar(Math.max(0, 1 - alt / 4) * 0.7));
      neu = true;
    });
    if (neu && this.spuren.instanceColor) this.spuren.instanceColor.needsUpdate = true;

    // Die Laterne der Fähre
    const bl = this.boot.gruppe.position, lo = this.boot.lampenOrt;
    u.uLichter.value[7].set(bl.x + lo.x, bl.y + lo.y, bl.z + lo.z, 8);
    u.uLichtFarben.value[7].setRGB(1.2, 0.7, 0.3);
  }
}

/** Kugel mit eigener Farbe, für kleine Körper */
function kugel(r: number, farbe: string, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry {
  return faerbe(new THREE.SphereGeometry(r, 10, 8).scale(sx, sy, sz), farbe);
}
