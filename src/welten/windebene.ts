// Die Windebene: eine weite Hochebene über einem Wolkenmeer, mit hohem Gras, alten Steinmauern und einzelnen Felsen.
// Der Wind kommt immer von Westen und wandert in Böen über das Land: Jede Böe ist eine Front, die man im Gras
// heranrollen sieht (das Windfeld steht in src/material.ts). Schlafend fegt ein grauer Sturm darüber.
//
// Lage (Norden ist -z): Man kommt im Süden an (z = 42), oben am Felspfad vom Spiegelsee. Im Westen bricht die Ebene
// an einer Kante ab, darunter liegt das Wolkenmeer. Im Norden steigt ein Kamm an, über den der Pass zum Garten führt.
// Die Orte und was erwachen kann, stehen in src/stufen/windebene.ts.

import * as THREE from 'three';
import { WINDEBENE } from '../stufen/windebene';
import { u, wachMaterial, eigen, eigenMaterial, KOPF, AUSGABE, boeBei, type Zusatz } from '../material';
import { zufall, glatt, misch, klemme, hash2, fbm, faerbe, verlauf, decke, zittere, verbinde, dreheZu } from '../geo';
import { baueKind, type Kind } from '../figuren';
import { Grundwelt, type Stimmung, type Berg } from '../grundwelt';
import { kurve, abstandLinie, F, bodenZusatz, abstandKarte, bluete, aufStrecke, laenge, aufWegLage, WELT_VS, type BodenOpt, type Platz } from '../bausteine';
import type { Klang } from '../audio';

const WECKBAR = WINDEBENE.weckbar, ORTE = WINDEBENE.orte;
const weich = (x: number): number => x * x * (3 - 2 * x);

// ---------- Lage der Dinge ----------

/** Die Kante im Westen: Hier bricht die Ebene ab. */
const kante = (z: number): number => -45.5 + 2.2 * Math.sin(z * 0.09 + 0.5) + 1.1 * Math.sin(z * 0.23 + 2.0);

/** Die Mauer, hinter der der Windschatten liegt. Sie läuft quer zum Wind von Süden nach Norden. */
const MAUER = kurve([[-14.3, 19.4], [-14.8, 23], [-14.6, 27], [-14.2, 30.5], [-14.6, 33.4]], 4);
const MAUER_X = -14.5, MAUER_VON = 19.4, MAUER_BIS = 33.4;
/** Alte Feldmauern, halb zerfallen */
const MAUERN_ALT = [
  kurve([[-37, -5], [-32, -10.5], [-27.5, -16], [-24.5, -23]], 4),
  kurve([[21, 31], [27, 27.5], [33.5, 25.5], [38, 21]], 4),
  kurve([[-30, 36], [-24, 39.5], [-17.5, 41]], 4),
];

/** Der Felsbuckel mitten in der Ebene (zweiter Ort der Stille) */
const BUCKEL = { x: 6, z: 0 };
/** Der Hügel mit dem Drachenpfosten und die kleine Anhöhe der Windräder */
const HUEGEL = { x: 24, z: -19 };
const PFOSTEN = [23, -18];
const RAEDER_MITTE = { x: 31, z: 6 };
const RAEDER = [[28.6, 3.2], [30.2, 0.4], [32.8, 2.6], [33.8, 6.8], [31.2, 9.2], [34.2, 10.8], [29.2, 7.6]];
/** Die Wimpelleine zwischen zwei Stangen, quer zum Wind */
const STANGE_A = [20, 8], STANGE_B = [19.5, 18.5];
/** Wo das Kind im Kreis rennt */
const KREIS = { x: 12, z: 16, rx: 7, rz: 5.5 };
/** Steinmännchen am Weg zum Pass */
const MAENNCHEN = [[-1.6, -9.6], [4.2, -14.6], [-4.8, -17.2], [3.2, -22.2], [-3.4, -25.6], [3.8, -28.4]];

/** Der Pfad über den Pass zum Garten, vom Fuss am Rand der Ebene bis auf den Sattel */
const PASS = kurve([[1, -31.5], [1.6, -36], [2.8, -41], [3.8, -46], [4.4, -50.5]], 5);
const PASS_OBEN = [4.6, -53.4];
const PASS_WEG = [...PASS, PASS_OBEN];
const PASS_L = laenge(PASS_WEG);
const passX = (z: number): number => 1 + klemme((-31.5 - z) / 22, 0, 1) * 3.6;
/** Wo das Kind mit dem Drachen am Fuss des Passes wartet */
const KIND_PASS = [3.4, -29.6];

/** Wege, ausgetreten im Gras */
const WEG_HAUPT = kurve([[1.5, 46], [0.5, 42], [-1.5, 36], [1, 28], [4.5, 19], [6.5, 9], [6.4, 3.2]], 5);
const WEG_NORD = kurve([[6, -2.8], [4.6, -8], [1.6, -14], [0, -20], [0.4, -26], [1, -31.5]], 5);
const WEG_MAUER = kurve([[-1.5, 36], [-6, 31.2], [-10.3, 28], [-12.1, 26.6]], 5);
const WEG_KANTE = kurve([[3.6, -9.6], [-8, -12], [-18, -12.6], [-28, -14], [-38.8, -15.6]], 5);
const WEG_OST = kurve([[6.8, 6], [13, 5], [20, 4.5], [25.8, 6.6]], 5);
const WEGE = [WEG_HAUPT, WEG_NORD, WEG_MAUER, WEG_KANTE, WEG_OST];
const wegAbstand = (x: number, z: number): number => {
  let d = Math.min(...WEGE.map((w) => abstandLinie(x, z, w)));
  if (z < -30) d = Math.min(d, abstandLinie(x, z, PASS_WEG));
  return d;
};

/** Beim Meditieren schaut man nach Westen, dem Wind und den Böen entgegen. */
const blickZiel = (x: number, z: number): [number, number] => [x - 30, z + 2];

/** Hinter den Orten der Stille steht beim Meditieren die Kamera. Dort steht weder Fels noch Stange. */
function imMeditationsBlick(x: number, z: number): boolean {
  for (const o of ORTE) {
    const [zx, zz] = blickZiel(o.x, o.z), dx = o.x - zx, dz = o.z - zz, l = Math.hypot(dx, dz);
    if (abstandLinie(x, z, [[o.x, o.z], [o.x + (dx / l) * 12, o.z + (dz / l) * 12]]) < 4.5) return true;
  }
  return false;
}

// ---------- Gelände ----------

const glocke = (x: number, z: number, mx: number, mz: number, r: number): number => Math.exp(-((x - mx) ** 2 + (z - mz) ** 2) / (r * r));

/** Gelände ohne den Pfad: sanfte Wellen, Buckel und Hügel, im Westen die Kante, im Norden der Kamm, ringsum fällt es ab */
function land(x: number, z: number): number {
  let h = 0.8 * Math.sin(x * 0.065 + 0.3) * Math.cos(z * 0.055 - 0.4) + 0.35 * Math.sin(x * 0.14 - z * 0.11 + 1) + (fbm(x * 0.035 + 4, z * 0.035 - 2) - 0.5) * 2.4;
  // Der Felsbuckel: oben flach, damit man darauf sitzen kann
  const db = Math.hypot(x - BUCKEL.x, z - BUCKEL.z);
  h += 1.55 * (1 - glatt(1.6, 5.6, db)) + 0.15 * Math.sin(x * 1.7 + z * 1.3) * glatt(1.4, 3, db) * (1 - glatt(4, 6, db));
  h += 2.8 * glocke(x, z, HUEGEL.x, HUEGEL.z, 6.5) + 0.8 * glocke(x, z, RAEDER_MITTE.x, RAEDER_MITTE.z, 6);
  // Hügel im Osten
  h += 3.2 * glocke(x, z, 38, -6, 11) + 2.2 * glocke(x, z, 36, 30, 10);
  // Der Kamm im Norden: Er steigt an und hat einen Sattel, über den der Pass führt
  const quer = Math.abs(x - passX(z));
  const kamm = 6.5 + 15 * glatt(3.5, 26, quer) + 4 * (fbm(x * 0.05 + 1, z * 0.05 + 7) - 0.5) * glatt(3, 10, quer);
  h += kamm * glatt(-30, -51, z) - glatt(-55, -95, z) * (kamm + 38);
  // Im Westen die Kante, darunter der Abgrund ins Wolkenmeer
  const k = kante(z);
  h -= 46 * glatt(k + 1.0, k - 8, x) + (fbm(x * 0.2, z * 0.2) - 0.5) * 3 * glatt(k + 0.5, k - 2, x);
  // Im Süden, Osten und hinter dem Kamm fällt das Land langsam unter die Wolken
  h -= Math.pow(Math.max(0, z - 47), 1.3) * 0.55 + Math.pow(Math.max(0, x - 42), 1.25) * 0.5;
  return h;
}

const H_FUSS = land(PASS[0][0], PASS[0][1]);
const H_OBEN = 6.6;
/** Höhe des Pfads über den Pass, s Meter vom Fuss */
const rampe = (s: number): number => {
  const f = klemme(s / PASS_L, 0, 1);
  return H_FUSS + (H_OBEN - H_FUSS) * (0.8 * f + 0.2 * f * f * (3 - 2 * f));
};

export function hoehe(x: number, z: number): number {
  let h = land(x, z);
  if (z < -28 && z > -62 && Math.abs(x - 3) < 14) {
    const k = aufWegLage(PASS_WEG, x, z);
    h = misch(h, rampe(k.s), 1 - glatt(1.8, 6.5, k.d));
  }
  return h;
}

// ---------- Farben ----------

const GRAS_BODEN = F('#7f7b47'), GRAS_HELL = F('#ab9b5b'), GRAS_GRUEN = F('#6b7742');
const FELS_HELL = F('#8f9197'), FELS_DUNKEL = F('#55585e'), FLECHTE = F('#aaa37b'), ERDE = F('#7d6c4d');
const TEMP = new THREE.Color();

function bodenFarbe(x: number, z: number, steil: number, c: THREE.Color): THREE.Color {
  const n = fbm(x * 0.09 + 3.3, z * 0.09 - 1.1), m = fbm(x * 0.33 - 7.7, z * 0.33 + 2.2);
  c.copy(GRAS_BODEN).lerp(GRAS_HELL, glatt(0.35, 0.7, m) * 0.75).lerp(GRAS_GRUEN, glatt(0.5, 0.78, n) * 0.6);
  c.lerp(ERDE, glatt(0.62, 0.8, m) * 0.25);
  // Fels: der Buckel, steile Stellen, die Kante und oben am Kamm
  const db = Math.hypot(x - BUCKEL.x, z - BUCKEL.z);
  const fels = Math.max(glatt(0.32, 0.55, steil + (n - 0.5) * 0.2), (1 - glatt(3.2, 5.2, db + (n - 0.5) * 2)) * 0.95, glatt(-0.5, -4, x - kante(z)));
  c.lerp(TEMP.copy(FELS_DUNKEL).lerp(FELS_HELL, glatt(0.3, 0.75, m)), fels);
  c.lerp(FLECHTE, fels * glatt(0.55, 0.78, n) * 0.45);
  return c;
}

// Stimmung: schlafend schiefergrau und stürmisch, erwacht warmes Gold mit langen Schatten
const STIMMUNG: Stimmung = {
  nebel: [F('#6c7178'), F('#d6ccb6')],
  dunst: [F('#858a92'), new THREE.Color(1.36, 1.12, 0.84)],
  sonne: [F('#b5bac2'), F('#ffe0ad')],
  himmel: [F('#979ea7'), F('#c2d0e2')],
  boden: [F('#5b5e64'), F('#8d8260')],
  gegen: [F('#858c96'), F('#c6c4d6')],
  dichte: [0.044, 0.0072],
  sonneKraft: [0.6, 3.1],
  schatten: [0.35, 0.85],
  himmelKraft: [2.1, 1.65],
  gegenKraft: [0.4, 0.55],
};

const MITTE = new THREE.Vector3(-2, 1, 2);
/** Die Sonne steht tief im Südwesten: Wer nach Westen in den Wind schaut, hat sie links vorn. */
const SONNE = new THREE.Vector3(-0.55, 0.34, 0.76);

/** Die Berge ragen aus dem Wolkenmeer. Man steht hoch, darum liegen sie tiefer und weiter weg. Der Gipfel im Norden ist der höchste; auch vom Pass aus bleibt er fern genug, um nicht wie eine Wand zu wirken. */
// Im Westen, wohin man an der Kante schaut, bleibt die Sicht offen: dort liegt nur das Wolkenmeer im Abendlicht.
const BERGE: Berg[] = [
  [20, -410, 180, 320], [-215, -360, 150, 175], [253, -322, 160, 178], [-380, -250, 140, 145], [402, -138, 160, 157],
  [-440, 230, 150, 130], [437, 104, 150, 153], [-300, 340, 160, 140], [345, 322, 150, 149], [-60, 430, 170, 136], [150, 437, 160, 145],
];

// ---------- Schattierungen ----------

/** Wolkenschatten jagen über die Ebene, wenn die Decke aufgerissen ist */
const WOLKEN_KOPF = /* glsl */ `uniform vec2 uWolkenZug; uniform float uWolkenSchatten;`;
const WOLKEN_FARBE = /* glsl */ `
  diffuseColor.rgb *= 1.0 - uWolkenSchatten * 0.42 * smoothstep(0.5, 0.68, fbm(vWelt.xz * 0.011 + uWolkenZug));`;

const BODEN: BodenOpt = { name: 'windboden', von: [-56, -62], groesse: [112, 112], bett: '#6f6a5c', wegRand: '#8c7c58', weg: '#ab976f', kiesel: '#b8ab90', extra: WOLKEN_FARBE };

/**
 * Das Wolkenmeer unter der Kante: gewölbte Wolkenkuppen, die langsam mit dem Wind ziehen.
 * Die Kuppen werden wie ein Gelände beleuchtet: zur tiefen Sonne hin golden, in den Mulden bläulich.
 */
const MEER_FS = /* glsl */ `
uniform vec2 uMeerZug;
varying vec3 vWelt;
varying vec2 vUv;
${KOPF}
// Wert (x) und Gefälle (yz) mehrerer gedrehter Lagen, wie wolkig, aber mit dem Gefälle für das Licht
vec3 kuppen(vec2 p) {
  vec3 s = vec3(0.0);
  float a = 0.5;
  mat2 dreh = mat2(1.616, 1.212, -1.212, 1.616), m = mat2(1.0);
  for (int i = 0; i < 4; i++) {
    vec3 n = weichRausch(p);
    s.x += a * n.x;
    s.yz += a * (n.yz * m);
    p = dreh * p + 19.7;
    m = dreh * m;
    a *= 0.48;
  }
  return s;
}
void main() {
  vec2 p = vWelt.xz * 0.014 + uMeerZug;
  vec3 k = kuppen(p);
  vec3 v = vWelt - cameraPosition;
  // In der Ferne werden die Kuppen flacher, sonst flimmert das Licht
  float flach = 1.0 / (1.0 + length(v) * 0.004);
  vec3 nrm = normalize(vec3(-k.y * 1.1 * flach, 1.0, -k.z * 1.1 * flach));
  float licht = clamp(dot(nrm, normalize(uSonne)) * 1.6 - 0.15, 0.0, 1.0);
  float kuppe = smoothstep(-0.3, 0.35, k.x);
  // Farben im linearen Raum: Die Mulden bleiben deutlich dunkler als die Kuppen
  vec3 mulde = mix(vec3(0.06, 0.07, 0.09), vec3(0.17, 0.19, 0.28), uGlobal);
  vec3 hell = mix(vec3(0.22, 0.23, 0.26), vec3(0.92, 0.8, 0.64), uGlobal);
  vec3 c = mix(mulde, hell, clamp(licht * 0.65 + kuppe * 0.5, 0.0, 1.0));
  // Zur Sonne hin glühen die Kuppen golden
  vec3 r = normalize(v);
  float s = pow(max(dot(normalize(vec3(r.x, 0.0, r.z)), normalize(vec3(uSonne.x, 0.0, uSonne.z))), 0.0), 3.0);
  c += vec3(0.5, 0.27, 0.08) * s * uGlobal * (0.35 + 0.65 * licht) * kuppe;
  gl_FragColor = vec4(nebel(c, vWelt, 0.0, 0.42), 1.0);
  ${AUSGABE}
}`;

/** Lichtpunkte, die mit dem Wind fliegen: schlafend grauer Staub, erwacht goldene Samen */
const FLUG_VS = /* glsl */ `
attribute float aPhase;
uniform float uZeit;
uniform float uVersatz;
uniform float uGroesse;
varying float vBlink;
void main() {
  vec3 p = position;
  p.x = mod(p.x + uVersatz * (0.7 + 0.6 * fract(aPhase * 7.31)), 120.0) - 60.0;
  p.y += sin(uZeit * 1.3 + aPhase * 5.0) * 0.4;
  p.z += sin(uZeit * 0.7 + aPhase * 3.0) * 1.2;
  vBlink = 0.55 + 0.45 * sin(uZeit * 2.1 + aPhase * 9.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uGroesse * (0.6 + 0.6 * fract(aPhase)) * 420.0 / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FLUG_FS = /* glsl */ `
uniform sampler2D uTex; uniform vec3 uFarbe; uniform float uAlpha;
varying float vBlink;
void main() {
  float a = texture2D(uTex, gl_PointCoord).a * uAlpha * vBlink;
  gl_FragColor = vec4(uFarbe * a, a);
  ${AUSGABE}
}`;

// ---------- Körper ----------

/** Hohes Gras: sechs lange Halme, die sich leicht nach aussen biegen. Unten dunkel, oben strohhell. */
function hohesGras(): THREE.BufferGeometry {
  const r = zufall(5);
  const pos: number[] = [], col: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let k = 0; k < 6; k++) {
    const w = (k / 6) * Math.PI * 2 + r() * 0.8, hoch = 0.62 + r() * 0.38, breit = 0.021 + r() * 0.012;
    const ca = Math.cos(w), sa = Math.sin(w), d0 = 0.03 + r() * 0.08, bieg = 0.05 + r() * 0.12;
    const basis = pos.length / 3;
    for (const t of [0, 0.42, 0.76]) {
      const b = breit * (1 - t * 0.75), aus = d0 + bieg * t * t;
      for (const seite of [-1, 1]) {
        pos.push(ca * aus - sa * b * seite, hoch * t, sa * aus + ca * b * seite);
        const f = 0.5 + 0.62 * t;
        col.push(f * 0.95, f, f * 0.78);
        nor.push(0, 1, 0);
      }
    }
    pos.push(ca * (d0 + bieg), hoch, sa * (d0 + bieg));
    col.push(1.22, 1.2, 1.0);
    nor.push(0, 1, 0);
    for (const a of [basis, basis + 2]) idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
    idx.push(basis + 4, basis + 5, basis + 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** Schafgarbe: drei Stängel mit flachen, weissen Dolden aus vielen kleinen Blüten */
function schafgarbe(): THREE.BufferGeometry {
  const r = zufall(17);
  const teile: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const w = r() * Math.PI * 2, d = 0.04 + r() * 0.1, hoch = 0.42 + r() * 0.22, x = Math.cos(w) * d, z = Math.sin(w) * d;
    teile.push(faerbe(new THREE.CylinderGeometry(0.006, 0.009, hoch, 4).translate(x, hoch / 2, z), '#6d7f45'));
    // Fiedrige Blätter am Stängel
    for (let j = 0; j < 2; j++) {
      const b = new THREE.BufferGeometry();
      const y = hoch * (0.25 + j * 0.25), q = w + j * 2.2;
      b.setAttribute('position', new THREE.Float32BufferAttribute([x, y, z, x + Math.cos(q) * 0.11, y + 0.06, z + Math.sin(q) * 0.11, x + Math.cos(q + 0.4) * 0.05, y + 0.07, z + Math.sin(q + 0.4) * 0.05], 3));
      teile.push(faerbe(b, '#7c8f4e'));
    }
    for (let j = 0; j < 9; j++) {
      const a = (j / 9) * Math.PI * 2, rr = j === 8 ? 0 : 0.035 + r() * 0.025;
      const bl = new THREE.CircleGeometry(0.019, 5).rotateX(-Math.PI / 2).translate(x + Math.cos(a) * rr, hoch + 0.012 - rr * 0.25, z + Math.sin(a) * rr);
      teile.push(faerbe(bl, j % 3 ? '#f5f2e8' : '#ece3c6'));
    }
  }
  const g = verbinde(teile);
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}

/** Ein Stein aus der Mauer: ein grober Quader, kantig */
function mauerstein(saat: number): THREE.BufferGeometry {
  return decke(verlauf(zittere(new THREE.BoxGeometry(1, 1, 1, 2, 2, 2), 0.07, saat), '#55585f', '#8f9196'), '#a8a27c', 0.7, 0.5);
}

/** Felsbrocken: kantig, schiefergrau, oben Flechten */
function felsbrocken(saat: number): THREE.BufferGeometry {
  const g = zittere(new THREE.IcosahedronGeometry(0.7, 1), 0.17, saat);
  g.scale(1, 0.72, 0.9);
  return decke(verlauf(g, '#4c4f56', '#8a8c92'), '#a9a27b', 0.75, 0.5);
}

/** Ein flacher Stein für die Steinmännchen */
function flachstein(saat: number): THREE.BufferGeometry {
  const g = zittere(new THREE.IcosahedronGeometry(0.5, 1), 0.08, saat);
  g.scale(1, 0.38, 0.82);
  return verlauf(g, '#5d6067', '#a3a49f');
}

/** Ein Windrad aus Papier: vier gerollte Flügel, abwechselnd zwei Farben, in der Mitte ein Knopf */
function windrad(a: string, b: string): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [];
  const ca = F(a), cb = F(b), c = new THREE.Color();
  const R = 0.28;
  for (let k = 0; k < 4; k++) {
    const w = (k / 4) * Math.PI * 2;
    const p = (r: number, dw: number, z: number) => [Math.cos(w + dw) * r, Math.sin(w + dw) * r, z];
    const ecken = [p(0.02, 0, 0), p(R, 0, 0.0), p(R * 0.82, 0.55, -0.07), p(0.02, 0, 0), p(R * 0.82, 0.55, -0.07), p(R * 0.45, 0.9, -0.02)];
    ecken.forEach((e, i) => {
      pos.push(...e);
      c.copy(k % 2 ? ca : cb).multiplyScalar(i === 2 || i === 4 ? 0.8 : 1);
      col.push(c.r, c.g, c.b);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return verbinde([g, faerbe(new THREE.SphereGeometry(0.03, 8, 6).translate(0, 0, 0.01), '#f2e9d2')]);
}

/** Der Drachen: eine Raute mit zwei Farben und einem Kreuz aus Stäben. Er schaut nach +z. */
function drachenGeo(): THREE.BufferGeometry {
  const oben = [0, 0.56, 0], links = [-0.38, 0.12, 0], rechts = [0.38, 0.12, 0], unten = [0, -0.46, 0], mitte = [0, 0.12, 0.04];
  const flaeche = (ecken: number[][], farbe: string) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(ecken.flat(), 3));
    g.computeVertexNormals();
    return faerbe(g, farbe);
  };
  return verbinde([
    flaeche([oben, links, mitte], '#d8452f'),
    flaeche([oben, mitte, rechts], '#e86a3a'),
    flaeche([links, unten, mitte], '#f2c14a'),
    flaeche([mitte, unten, rechts], '#f6d36a'),
    faerbe(new THREE.CylinderGeometry(0.008, 0.008, 1.02, 4).translate(0, 0.05, 0.02), '#5a4632'),
    faerbe(new THREE.CylinderGeometry(0.008, 0.008, 0.76, 4).rotateZ(Math.PI / 2).translate(0, 0.12, 0.02), '#5a4632'),
  ]);
}

/** Eine Schleife am Schwanz des Drachens */
function schleife(farbe: string): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -0.09, 0.04, 0, -0.09, -0.04, 0, 0, 0, 0, 0.09, -0.04, 0, 0.09, 0.04, 0], 3));
  g.computeVertexNormals();
  return faerbe(g, farbe);
}

/** Ein Wimpel: ein Dreieck, das von der Leine herabhängt */
function wimpelGeo(farbe: string): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.14, 0, 0, 0.14, 0, -0.32, 0], 3));
  g.computeVertexNormals();
  return faerbe(g, farbe);
}

// ---------- Die Landschaft ----------

/** Ein Stein, der beim Erwachen von seinem Platz im Gras an seinen Platz in Mauer oder Steinmännchen fliegt */
interface Lose {
  fest: THREE.Matrix4;
  lose: THREE.Matrix4;
  /** Ab welchem Wachheitsgrad er sich auf den Weg macht */
  ab: number;
}

interface PassHalm {
  x: number;
  y: number;
  z: number;
  s: number;
  sy: number;
  /** Wie weit oben am Pfad (0 = Fuss, 1 = Sattel) */
  t: number;
  /** Richtung, in die er verweht liegt und in die er sich beim Erwachen biegt */
  rotZu: number;
  rotWeg: number;
  ax: number;
  az: number;
}

type KindModus = 'kreis' | 'hin' | 'steht' | 'zumDrachen' | 'zumPass' | 'pass';

/** Dreht einen Versatz auf den Hang des Passes (wie im Spiel beim Aufstieg) */
const gedreht = (dx: number, dz: number, phi: number): number[] => {
  const c = Math.cos(phi), s = Math.sin(phi);
  return [dx * c + dz * s, -dx * s + dz * c];
};

export class Windebene extends Grundwelt {
  kind!: Kind;
  gelaende!: THREE.Mesh;
  /** Der Pfad über den Pass, vom Fuss bis oben auf den Sattel, und wie er gedreht ist (0 = genau nach Norden) */
  aufstiegWeg: number[][] = [PASS[0], ...PASS.slice(1), PASS_OBEN];
  aufstiegDreh = Math.atan2(-(PASS_OBEN[0] - PASS[0][0]), -(PASS_OBEN[1] - PASS[0][1]));
  aufstiegZeit = { los: 8.6, oben: 23 };

  private gitter = new Map<number, number[][]>();
  private wolkenWerte = { uWolkenZug: { value: new THREE.Vector2() }, uWolkenSchatten: { value: 0 } };
  private meerWerte = { uMeerZug: { value: new THREE.Vector2() } };
  private flugWerte = { uVersatz: { value: 0 }, uAlpha: { value: 0 }, uFarbe: { value: new THREE.Color() }, uGroesse: { value: 0.05 } };
  private steinMat!: THREE.Material;
  private holzMat!: THREE.Material;
  private passHalme: PassHalm[] = [];
  private passMesh!: THREE.InstancedMesh;
  private passStand = -1;
  /** Ob der Pfad über den Pass frei ist */
  private passOffen = false;
  private passKlang = 0;
  private mauerLose: Lose[] = [];
  private mauerMesh!: THREE.InstancedMesh;
  private mauerStand = -1;
  private mauerGelegt = -1;
  private maennchen: Lose[] = [];
  private maennchenMesh!: THREE.InstancedMesh;
  private maennchenStand = -1;
  private maennchenGelegt = -1;
  private schafMat!: THREE.Material;
  private raeder: { rad: THREE.Mesh; x: number; z: number; w: number; v: number }[] = [];
  private leine!: THREE.Line;
  private wimpel: { g: THREE.Group; t: number; p: number }[] = [];
  private drachen!: THREE.Group;
  private drachenMat!: THREE.Material;
  private schwanz: THREE.Mesh[] = [];
  private schnur!: THREE.Line;
  private drachenOrt = new THREE.Vector3();
  private drachenFrei = false;
  /** Das Kind hält die Schnur (sonst ist sie am Pfosten festgebunden) */
  private drachenInHand = false;
  private fetzen: { s: THREE.Sprite; x: number; y: number; z: number; v: number }[] = [];
  private flug!: THREE.Points;
  private zeit = 0;
  private spielerX = 0;
  private spielerZ = 0;
  private boeDa = false;
  private hilfM = new THREE.Matrix4();
  private hilfQ = new THREE.Quaternion();
  private hilfQ2 = new THREE.Quaternion();
  private hilfV = new THREE.Vector3();
  private hilfV2 = new THREE.Vector3();
  private hilfS = new THREE.Vector3();
  private hilfE = new THREE.Euler();
  // Das Kind: wo es ist, was es tut
  private kindModus: KindModus = 'kreis';
  private kx = KREIS.x + KREIS.rx;
  private kz = KREIS.z;
  private kDreh = Math.PI;
  private kSchritt = 0;
  private kTempo = 0;
  private kVor = 1;
  private kHaelt = false;
  private kreisT = 0;
  private kindAufstieg = false;
  private letztT = 0;

  constructor(mobil: boolean) {
    super(mobil, WECKBAR, ORTE, STIMMUNG);
    this.ankunft = { x: 0.3, z: 41.2, dreh: Math.PI, blick: 0 };
    this.startBlick = { ort: new THREE.Vector3(3, 8.5, 60), blick: new THREE.Vector3(-1, 2.5, 16), schwenk: 5 };
    this.uebergaenge = [{ x: 1.4, z: 45.3, ziel: 'spiegelsee', text: 'Hinunter zum Spiegelsee' }];
    this.kameraRand = 0.3;
    this.schwadenRest = 0.08;
    u.uSaum.value.set(-24, 0.92, 42);
    u.uWindRicht.value.set(1, 0);
    u.uWindFeld.value.set(1.05, 0.42, 1, 1);
    u.uStill.value.set(0, 0, 1, 0);
    this.baueLicht(MITTE, SONNE);
    this.baueHimmel();
    this.himmelRosa.uRosa.value.set('#f2cf9c');
    this.himmelRosa.uRosaKraft.value = 0.3;
    this.baueGelaende();
    this.baueMauern();
    this.baueFelsen();
    this.bauePflanzen();
    this.baueOrte();
    this.baueWeckbares();
    this.baueFiguren();
    this.baueFerne();
    this.baueLuft();
    this.baueZeiger();
  }

  hoehe(x: number, z: number): number {
    return hoehe(x, z);
  }

  get begegnung(): THREE.Group {
    return this.kind.gruppe;
  }

  /** Die flachen Steine an den Orten der Stille: Man steht und sitzt auf ihnen */
  private platte(x: number, z: number): number {
    for (const i of [0, 2]) {
      const o = ORTE[i];
      if ((x - o.x) ** 2 + (z - o.z) ** 2 < 1.05 * 1.05) return hoehe(o.x, o.z) + 0.16;
    }
    return -Infinity;
  }

  protected plattform(x: number, z: number): number {
    return this.platte(x, z);
  }

  begehbar(x: number, z: number): boolean {
    // Der Pfad über den Pass, sobald er frei ist, und oben der Sattel
    if (this.passOffen && z < -29 && (aufWegLage(PASS, x, z).d < 1.0 || Math.hypot(x - PASS_OBEN[0], z - PASS_OBEN[1]) < 2.6)) return true;
    if (x < kante(z) + 2.2 || x > 41 || z > 46.6 || z < -32.6) return false;
    return !this.imWeg(x, z);
  }

  blumeMoeglich(x: number, z: number): boolean {
    return x > kante(z) + 1.6 && z > -32 && !this.imWeg(x, z);
  }

  private imWeg(x: number, z: number): boolean {
    const liste = this.gitter.get(Math.floor(x / 4) * 1000 + Math.floor(z / 4));
    if (!liste) return false;
    for (const [bx, bz, r] of liste) if ((x - bx) ** 2 + (z - bz) ** 2 < r * r) return true;
    return false;
  }

  private merke(x: number, z: number, r: number): void {
    for (let gx = Math.floor((x - r) / 4); gx <= Math.floor((x + r) / 4); gx++) {
      for (let gz = Math.floor((z - r) / 4); gz <= Math.floor((z + r) / 4); gz++) {
        const k = gx * 1000 + gz;
        if (!this.gitter.has(k)) this.gitter.set(k, []);
        this.gitter.get(k)!.push([x, z, r]);
      }
    }
  }

  meditationsBlick(x: number, z: number): { ziel: [number, number] | null; abstand: number; hoehe: number; blick: number } {
    // Über die Figur hinweg nach Westen, dem Wind entgegen: Man sieht die Böen durchs Gras heranrollen.
    return { ziel: blickZiel(x, z), abstand: 8.6, hoehe: 3.0, blick: 1.6 };
  }

  /** Wie stark der Wind hier gerade weht: Grundkraft und Böe, hinter der Mauer schwächer. Wie in der Schattierung. */
  windAn(x: number, z: number): number {
    const f = u.uWindFeld.value, s = u.uSchutz.value;
    const wa = this.wachAn(x, z), hinter = x - s.x;
    const schutz = s.w * (hinter >= 0 ? 1 : 0) * (1 - glatt(2, 7.5, hinter)) * (1 - glatt(0, 2.5, Math.max(s.y - z, z - s.z)));
    return (misch(f.x, 0.26, wa) + f.y * boeBei(x, z, this.zeit)) * (1 - 0.75 * schutz) + f.z * (1 - wa) * 0.3;
  }

  /** Ruhe um die meditierende Figur: Dort teilen sich die Böen. kraft 0 = aus. */
  setzeStille(x: number, z: number, radius: number, kraft: number): void {
    u.uStill.value.set(x, z, radius, kraft);
  }

  /** Wo ein Fels oder eine Stange stehen darf */
  private platzFrei(x: number, z: number, rand: number): boolean {
    if (x < kante(z) + 2 + rand || z > 45 || z < -31) return false;
    if (wegAbstand(x, z) < 1.4 + rand) return false;
    for (const o of ORTE) if (Math.hypot(x - o.x, z - o.z) < 3.2 + rand) return false;
    for (const w of WECKBAR) if (w.stehen && Math.hypot(x - w.stehen[0], z - w.stehen[1]) < 2.2 + rand) return false;
    if (Math.hypot(x - BUCKEL.x, z - BUCKEL.z) < 5 + rand || Math.hypot(x - HUEGEL.x, z - HUEGEL.z) < 5 + rand) return false;
    if (Math.hypot((x - KREIS.x) / (KREIS.rx + 2), (z - KREIS.z) / (KREIS.rz + 2)) < 1.2) return false;
    if (Math.hypot(x - RAEDER_MITTE.x, z - RAEDER_MITTE.z) < 6.5 + rand) return false;
    if (abstandLinie(x, z, MAUER) < 2.6 + rand || abstandLinie(x, z, [STANGE_A, STANGE_B]) < 2 + rand) return false;
    if (MAENNCHEN.some(([mx, mz]) => Math.hypot(x - mx, z - mz) < 2 + rand)) return false;
    if (imMeditationsBlick(x, z) || this.imWeg(x, z)) return false;
    return true;
  }

  // ---------- Aufbau ----------

  private baueGelaende(): void {
    // Ein Gitter: fein auf der Ebene und am Pass, nach aussen immer gröber. Dort liegt das Gelände ohnehin unter den Wolken.
    const achse = (von: number, bis: number, kernVon: number, kernBis: number, fein: number): number[] => {
      const a: number[] = [];
      for (let x = von; x < bis; ) {
        a.push(x);
        const d = x < kernVon ? kernVon - x : x > kernBis ? x - kernBis : 0;
        x += fein * (1 + d * 0.09);
      }
      a.push(bis);
      return a;
    };
    const fein = this.mobil ? 1.05 : 0.78;
    const xs = achse(-115, 105, -50, 44, fein), zs = achse(-115, 105, -62, 50, fein);
    const nx = xs.length, nz = zs.length;
    const pos = new Float32Array(nx * nz * 3), idx: number[] = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) pos.set([xs[i], hoehe(xs[i], zs[j]), zs[j]], (j * nx + i) * 3);
    for (let j = 0; j < nz - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const p = geo.attributes.position, nor = geo.attributes.normal, farben = new Float32Array(p.count * 3), c = this.farbe;
    for (let i = 0; i < p.count; i++) {
      bodenFarbe(p.getX(i), p.getZ(i), 1 - nor.getY(i), c);
      farben.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(farben, 3));
    const karte = abstandKarte(BODEN.von, BODEN.groesse, wegAbstand, () => 99);
    this.texturen.push(karte);
    const z = bodenZusatz(karte, BODEN);
    z.kopf += WOLKEN_KOPF;
    Object.assign(z.uniforms, this.wolkenWerte);
    this.gelaende = new THREE.Mesh(geo, wachMaterial({ vertexColors: true, detail: 1, zusatz: z }));
    this.gelaende.receiveShadow = true;
    this.scene.add(this.gelaende);
    this.klickbar.push(this.gelaende);
  }

  /** Mauern aus groben Steinen, in drei Lagen. In der Mauer des Windschattens fehlen Steine, sie liegen daneben im Gras. */
  private baueMauern(): void {
    const r = zufall(31);
    this.steinMat = wachMaterial({ vertexColors: true, kantig: true });
    const fest: { m: THREE.Matrix4; c: THREE.Color }[] = [];
    const legen = (linie: number[][], fehlt: number[], loseAnteil: number) => {
      const L = laenge(linie);
      for (let lage = 0; lage < 3; lage++) {
        for (let s = lage * 0.23; s < L - 0.25; ) {
          const len = 0.42 + r() * 0.3, mitte = Math.min(L - 0.15, s + len / 2);
          s += len + 0.02;
          if (r() < fehlt[lage]) continue;
          const p = aufStrecke(linie, mitte / L);
          const hoch = 0.26 + r() * 0.06, tief = 0.52 - lage * 0.07 + r() * 0.05;
          const y = hoehe(p.x, p.z) - 0.02 + lage * 0.27 + hoch / 2;
          const m = new THREE.Matrix4().compose(
            this.hilfV.set(p.x + (r() - 0.5) * 0.06, y, p.z + (r() - 0.5) * 0.06),
            this.hilfQ.setFromEuler(this.hilfE.set((r() - 0.5) * 0.08, p.dreh - Math.PI / 2 + (r() - 0.5) * 0.12, (r() - 0.5) * 0.08)),
            this.hilfS.set(len, hoch, tief),
          );
          const t = 0.8 + r() * 0.35, farbe = new THREE.Color(t, t, t * (0.96 + r() * 0.08));
          if (lage > 0 && r() < loseAnteil) {
            // Er liegt neben der Mauer im Gras, bis der Windschatten erwacht
            const seite = r() < 0.5 ? -1 : 1, weit = 0.9 + r() * 1.4;
            const lx = p.x + Math.cos(p.dreh) * seite * weit, lz = p.z - Math.sin(p.dreh) * seite * weit;
            const lose = new THREE.Matrix4().compose(
              this.hilfV.set(lx, hoehe(lx, lz) + hoch * 0.3, lz),
              this.hilfQ.setFromEuler(this.hilfE.set((r() - 0.5) * 0.6, r() * 6.28, (r() - 0.5) * 0.6)),
              this.hilfS.set(len, hoch, tief),
            );
            this.mauerLose.push({ fest: m, lose, ab: 0 });
          } else fest.push({ m, c: farbe });
        }
      }
      for (let s = 0; s < L; s += 0.6) {
        const p = aufStrecke(linie, s / L);
        this.merke(p.x, p.z, 0.55);
      }
    };
    legen(MAUER, [0, 0.03, 0.12], 0.4);
    for (const m of MAUERN_ALT) legen(m, [0.08, 0.32, 0.62], 0);
    const geo = mauerstein(2);
    const mesh = new THREE.InstancedMesh(geo, this.steinMat, fest.length);
    fest.forEach((f, i) => {
      mesh.setMatrixAt(i, f.m);
      mesh.setColorAt(i, f.c);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    this.scene.add(mesh);
    // Die losen Steine fliegen von Süden nach Norden nacheinander an ihren Platz
    this.mauerLose.sort((a, b) => a.fest.elements[14] - b.fest.elements[14]);
    this.mauerLose.forEach((l, i) => (l.ab = 0.04 + (i / this.mauerLose.length) * 0.6));
    this.mauerMesh = new THREE.InstancedMesh(geo, this.steinMat, Math.max(1, this.mauerLose.length));
    this.mauerMesh.castShadow = this.mauerMesh.receiveShadow = true;
    this.scene.add(this.mauerMesh);
    this.stelleMauer(0);
  }

  /** Stellt die losen Steine der Mauer: wach = 0 liegen sie im Gras, 1 sitzen sie in der Mauer */
  private stelleMauer(wach: number): void {
    if (Math.abs(wach - this.mauerStand) < 0.002) return;
    this.mauerStand = wach;
    const gelegt = this.stelleLose(this.mauerLose, this.mauerMesh, wach, 0.7);
    if (this.mauerGelegt >= 0) for (let i = this.mauerGelegt; i < gelegt; i++) this.klaenge.push({ art: 'stein', laut: 0.45 + (i % 3) * 0.1, i });
    this.mauerGelegt = gelegt;
  }

  /** Setzt lose Steine auf ihrem Bogen ins Gitter. Gibt zurück, wie viele schon sitzen. */
  private stelleLose(liste: Lose[], mesh: THREE.InstancedMesh, wach: number, bogen: number): number {
    const a = this.hilfV, b = this.hilfV2, qa = this.hilfQ, qb = this.hilfQ2, s = this.hilfS;
    let gelegt = 0;
    liste.forEach((l, i) => {
      const k = glatt(l.ab, l.ab + 0.28, wach);
      if (k >= 0.999) gelegt++;
      l.lose.decompose(a, qa, s);
      l.fest.decompose(b, qb, s);
      a.lerp(b, k).y += Math.sin(k * Math.PI) * bogen;
      qa.slerp(qb, k);
      this.hilfM.compose(a, qa, s);
      mesh.setMatrixAt(i, this.hilfM);
    });
    mesh.instanceMatrix.needsUpdate = true;
    return gelegt;
  }

  private baueFelsen(): void {
    const r = this.rnd;
    [felsbrocken(3), felsbrocken(9)].forEach((geo, k) => {
      // Einzelne Felsen auf der Ebene
      const ebene = this.sammle(this.mobil ? 12 : 16, () => {
        const x = -40 + r() * 78, z = -29 + r() * 72, gross = r() < 0.45;
        if (!this.platzFrei(x, z, gross ? 1.6 : 0.6)) return null;
        const s = gross ? 1.3 + r() * 1.5 : 0.4 + r() * 0.7;
        return { x, y: hoehe(x, z) - 0.3 * s, z, s, sy: s * (0.6 + r() * 0.5), rot: r() * 6.28, neig: (r() - 0.5) * 0.3 };
      });
      // Brocken am Fuss des Buckels, am Kamm und an der Kante
      const rand = this.sammle(this.mobil ? 22 : 34, () => {
        const wo = r();
        let x: number, z: number;
        if (wo < 0.2) {
          const w = r() * Math.PI * 2, d = 4.6 + r() * 1.6;
          x = BUCKEL.x + Math.cos(w) * d;
          z = BUCKEL.z + Math.sin(w) * d;
          if (imMeditationsBlick(x, z) || wegAbstand(x, z) < 1.4) return null;
        } else if (wo < 0.7) {
          x = -42 + r() * 80;
          z = -34 - r() * 22;
          if (aufWegLage(PASS_WEG, x, z).d < 5 + (k ? 1 : 0)) return null;
        } else {
          z = -30 + r() * 72;
          x = kante(z) + 0.5 + r() * 2.2;
          if (Math.hypot(x - ORTE[2].x, z - ORTE[2].z) < 5) return null;
        }
        const s = 0.6 + r() * 2.2;
        return { x, y: hoehe(x, z) - 0.32 * s, z, s, sy: s * (0.55 + r() * 0.5), rot: r() * 6.28, neig: (r() - 0.5) * 0.4 };
      });
      const liste = [...ebene, ...rand];
      this.setze(geo, this.steinMat, liste, true);
      for (const b of liste) {
        this.merke(b.x, b.z, 0.6 * b.s + 0.15);
        if (b.s > 1.2) this.hindernisse.push({ x: b.x, z: b.z, r: 0.55 * b.s, y0: b.y, y1: b.y + 1.1 * (b.sy ?? b.s) });
      }
    });
    // Die Stufen des Felspfads, der hinunter zum Spiegelsee führt
    const stufen: Platz[] = [];
    for (let i = 0; i < 8; i++) {
      const x = 1.5 + i * 0.16, z = 46.4 + i * 0.85;
      stufen.push({ x, y: hoehe(x, z) - 0.06, z, s: 1.05, sy: 0.7, rot: 0.15 + (hash2(i, 3) - 0.5) * 0.2 });
    }
    this.setze(flachstein(8), this.steinMat, stufen, true);
  }

  private bauePflanzen(): void {
    const r = this.rnd, c = this.farbe;
    const TON = F('#8f8b4d'), STROH = F('#cbb56d'), GRUEN = F('#788b49');

    // Hohes Gras überall auf der Ebene, dünner oben am Kamm. Das Gras auf dem Pfad über den Pass liegt verweht darüber.
    const windgras: Zusatz = { name: 'windgras', kopf: WOLKEN_KOPF, farbe: WOLKEN_FARBE, uniforms: this.wolkenWerte };
    const grasMat = wachMaterial({ vertexColors: true, biege: 1.25, side: THREE.DoubleSide, normalOben: true, zusatz: windgras });
    const grasGeo = hohesGras();
    const passListe: Platz[] = [];
    const liste = this.sammle(this.mobil ? 9500 : 22000, () => {
      const x = -45 + r() * 87, z = -40 + r() * 87;
      if (x < kante(z) + 1.2 || z > 46.6) return null;
      if (z < -32 && r() < glatt(-32, -44, z) * 0.9) return null;
      const dp = z < -29 ? aufWegLage(PASS_WEG, x, z) : null;
      const aufPass = dp !== null && dp.d < 1.7;
      if (!aufPass && wegAbstand(x, z) < 0.62 + r() * 0.35) return null;
      if (this.platte(x, z) > -Infinity || ORTE.some((o) => Math.hypot(x - o.x, z - o.z) < 1.5)) return null;
      if (Math.hypot(x - BUCKEL.x, z - BUCKEL.z) < 3.4 + r() * 1.2) return null;
      if (this.imWeg(x, z) && r() < 0.85) return null;
      const h = hoehe(x, z);
      c.copy(TON).lerp(STROH, hash2(x * 0.21, z * 0.21) * 0.75).lerp(GRUEN, hash2(z * 0.13, x * 0.17) * 0.5).multiplyScalar(0.88 + r() * 0.24);
      const s = 0.85 + r() * 0.4;
      const p = { x, y: h - 0.03, z, s, sy: s * (0.72 + r() * 0.6), rot: r() * 6.28, farbe: c.clone() };
      if (aufPass) {
        passListe.push(p);
        return null;
      }
      return p;
    });
    this.gras = this.setze(grasGeo, grasMat, liste);
    this.gras.frustumCulled = false;
    this.grasVoll = liste.length;

    // Das verwehte Gras auf dem Pfad über den Pass
    for (const p of passListe) {
      const a = aufWegLage(PASS_WEG, p.x, p.z), q = aufStrecke(PASS_WEG, a.s / PASS_L);
      const qx = Math.cos(q.dreh), qz = -Math.sin(q.dreh);
      const seite = (p.x - q.x) * qx + (p.z - q.z) * qz < 0 ? -1 : 1;
      const ax = qx * seite, az = qz * seite;
      const rotZu = Math.PI / 2 + (r() - 0.5) * 0.7;
      let rotWeg = Math.atan2(ax, az) + (r() - 0.5) * 0.4;
      rotWeg = rotZu + Math.atan2(Math.sin(rotWeg - rotZu), Math.cos(rotWeg - rotZu));
      this.passHalme.push({ x: p.x, y: p.y, z: p.z, s: p.s, sy: p.sy ?? p.s, t: a.s / PASS_L, rotZu, rotWeg, ax, az });
    }
    this.passMesh = new THREE.InstancedMesh(grasGeo, grasMat, Math.max(1, this.passHalme.length));
    passListe.forEach((p, i) => this.passMesh.setColorAt(i, p.farbe!));
    this.passMesh.receiveShadow = true;
    this.passMesh.frustumCulled = false;
    this.scene.add(this.passMesh);
    this.stellePass(0);

    // Kleine Blumen in Flecken: Glockenblumen, Klee, Rosa
    const farben = ['#8f7fd6', '#a596e6', '#f2e6b0', '#e9a0b8'].map(F);
    this.setze(bluete(0.042, 0.13), wachMaterial({ vertexColors: true, biege: 0.7, side: THREE.DoubleSide, normalOben: true }), this.sammle(this.mobil ? 260 : 520, () => {
      const x = -42 + r() * 82, z = -30 + r() * 75;
      if (x < kante(z) + 2 || wegAbstand(x, z) < 1 || hash2(Math.round(x / 4), Math.round(z / 4)) < 0.6) return null;
      return { x, y: hoehe(x, z), z, s: 0.8 + r() * 0.6, rot: r() * 6.28, farbe: farben[Math.floor(r() * 4)] };
    }));

    // Die Schafgarbe im Westen: Sie wächst erst, wenn sie erwacht
    const sg = WECKBAR.find((w) => w.id === 'schafgarbe')!;
    this.schafMat = wachMaterial({ vertexColors: true, biege: 0.9, side: THREE.DoubleSide, normalOben: true });
    eigen(this.schafMat).uWachsen.value = 0.001;
    const weiss = new THREE.Color(1, 1, 1), rosa = F('#f6d8dc');
    this.setze(schafgarbe(), this.schafMat, this.sammle(this.mobil ? 110 : 220, () => {
      const w = r() * Math.PI * 2, d = Math.sqrt(r()) * sg.radius * 0.95;
      const x = sg.x + Math.cos(w) * d, z = sg.z + Math.sin(w) * d;
      if (x < kante(z) + 2 || wegAbstand(x, z) < 1 || this.imWeg(x, z) || abstandLinie(x, z, MAUERN_ALT[0]) < 0.8) return null;
      return { x, y: hoehe(x, z) - 0.02, z, s: 0.85 + r() * 0.4, rot: r() * 6.28, farbe: r() < 0.15 ? rosa : weiss };
    }));

    this.baueAtemblumen();
  }

  /** Das verwehte Gras auf dem Pass: e = 0 liegt es quer über dem Pfad, 1 hat es sich zu beiden Seiten gebogen */
  private stellePass(e: number): void {
    if (Math.abs(e - this.passStand) < 0.002) return;
    this.passStand = e;
    this.passHalme.forEach((h, i) => {
      const k = glatt(h.t * 0.7, h.t * 0.7 + 0.3, e);
      this.hilfQ.setFromEuler(this.hilfE.set(misch(1.15, 0.85, k), misch(h.rotZu, h.rotWeg, k), 0, 'YXZ'));
      this.hilfM.compose(this.hilfV.set(h.x + h.ax * k * 0.35, h.y, h.z + h.az * k * 0.35), this.hilfQ, this.hilfS.set(h.s, h.sy * misch(0.85, 1, k), h.s));
      this.passMesh.setMatrixAt(i, this.hilfM);
    });
    this.passMesh.instanceMatrix.needsUpdate = true;
  }

  private baueOrte(): void {
    const [o1, , o3] = ORTE;
    // Ort 1 und 3: ein flacher Stein im Gras. Ort 2 ist der Buckel selbst.
    const platte = (saat: number, farbe: string, hell: string) =>
      verlauf(zittere(new THREE.CylinderGeometry(1.22, 1.38, 0.5, 11, 2), 0.05, saat).translate(0, -0.25, 0), farbe, hell);
    const p1 = new THREE.Mesh(platte(3, '#5a5d64', '#94948e'), this.steinMat);
    p1.scale.set(1, 1, 0.85);
    this.stelle(p1, o1.x, o1.z, 0.16);
    const p3 = new THREE.Mesh(platte(9, '#53565e', '#8b8d93'), this.steinMat);
    p3.scale.set(0.95, 1, 0.85);
    p3.rotation.y = 0.6;
    this.stelle(p3, o3.x, o3.z, 0.16);
    this.baueSaeulen();
  }

  private baueWeckbares(): void {
    const r = zufall(57);
    this.holzMat = wachMaterial({ vertexColors: true });

    // Die Wimpel: zwei Stangen, eine Leine dazwischen, daran bunte Dreiecke
    const stangen = verbinde([STANGE_A, STANGE_B].map(([x, z]) => verlauf(new THREE.CylinderGeometry(0.05, 0.065, 3.1, 7).translate(x, hoehe(x, z) + 1.45, z), '#4d3d2e', '#7d654b')));
    const sm = new THREE.Mesh(stangen, this.holzMat);
    sm.castShadow = sm.receiveShadow = true;
    this.scene.add(sm);
    for (const [x, z] of [STANGE_A, STANGE_B]) this.merke(x, z, 0.3);
    this.leine = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3)), new THREE.LineBasicMaterial({ color: '#3d342c' }));
    this.leine.frustumCulled = false;
    this.scene.add(this.leine);
    const farben = ['#d8452f', '#f2c14a', '#3c76c9', '#4f9a52', '#f4efe2', '#e07b39'];
    const wm = wachMaterial({ vertexColors: true, side: THREE.DoubleSide });
    for (let i = 0; i < 13; i++) {
      const g = new THREE.Group();
      const m = new THREE.Mesh(wimpelGeo(farben[i % farben.length]), wm);
      m.castShadow = true;
      g.add(m);
      this.scene.add(g);
      this.wimpel.push({ g, t: (i + 1) / 14, p: r() * 6.28 });
    }

    // Die Windräder auf der kleinen Anhöhe im Osten: Stäbe mit Rädern aus Papier, die nach Westen in den Wind schauen
    const hoeheRad = (i: number) => 0.95 + (i % 3) * 0.3;
    const staebe = verbinde(RAEDER.map(([x, z], i) => verlauf(new THREE.CylinderGeometry(0.018, 0.024, hoeheRad(i) + 0.1, 5).translate(x, hoehe(x, z) + hoeheRad(i) / 2 - 0.05, z), '#5a4632', '#8a6d4c')));
    const st = new THREE.Mesh(staebe, this.holzMat);
    st.castShadow = true;
    this.scene.add(st);
    const paare: [string, string][] = [['#d8452f', '#f4efe2'], ['#3c76c9', '#f2c14a'], ['#4f9a52', '#f4efe2'], ['#e07b39', '#3c76c9'], ['#f2c14a', '#d8452f'], ['#f4efe2', '#3c76c9'], ['#d8452f', '#4f9a52']];
    const rm = wachMaterial({ vertexColors: true, side: THREE.DoubleSide });
    RAEDER.forEach(([x, z], i) => {
      const rad = new THREE.Mesh(windrad(...paare[i % paare.length]), rm);
      rad.castShadow = true;
      rad.scale.setScalar(1 + (i % 2) * 0.35);
      const halter = new THREE.Group();
      halter.position.set(x - 0.03, hoehe(x, z) + hoeheRad(i) - 0.02, z);
      halter.rotation.y = -Math.PI / 2;
      halter.add(rad);
      this.scene.add(halter);
      this.raeder.push({ rad, x, z, w: r() * 6.28, v: 0 });
      this.merke(x, z, 0.3);
    });

    // Steinmännchen am Weg zum Pass: Ihre Steine liegen verstreut, beim Erwachen stapeln sie sich
    MAENNCHEN.forEach(([mx, mz], k) => {
      const n = 4 + (k % 3);
      let y = hoehe(mx, mz) - 0.04;
      for (let j = 0; j < n; j++) {
        const s = 0.66 - j * 0.08 + (hash2(k, j) - 0.5) * 0.08;
        const fest = new THREE.Matrix4().compose(
          this.hilfV.set(mx + (hash2(k, j + 9) - 0.5) * 0.06, y + 0.16 * s, mz + (hash2(k + 3, j) - 0.5) * 0.06),
          this.hilfQ.setFromEuler(this.hilfE.set((hash2(j, k) - 0.5) * 0.12, hash2(k, j * 3) * 6.28, (hash2(j * 2, k) - 0.5) * 0.12)),
          this.hilfS.set(s, s, s),
        );
        y += 0.32 * s;
        const w = r() * 6.28, d = 0.7 + r() * 1.1, lx = mx + Math.cos(w) * d, lz = mz + Math.sin(w) * d;
        const lose = new THREE.Matrix4().compose(
          this.hilfV.set(lx, hoehe(lx, lz) + 0.05 * s, lz),
          this.hilfQ.setFromEuler(this.hilfE.set((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5)),
          this.hilfS.set(s, s, s),
        );
        this.maennchen.push({ fest, lose, ab: 0 });
      }
      this.merke(mx, mz, 0.5);
    });
    this.maennchen.forEach((l, i) => (l.ab = 0.03 + (i / this.maennchen.length) * 0.62));
    this.maennchenMesh = new THREE.InstancedMesh(flachstein(6), this.steinMat, this.maennchen.length);
    this.maennchenMesh.castShadow = this.maennchenMesh.receiveShadow = true;
    this.scene.add(this.maennchenMesh);
    this.stelleMaennchen(0);

    // Oben auf dem Sattel stehen zwei grosse Steinmänner wie ein Tor
    const tor: Platz[] = [];
    for (const seite of [-1, 1]) {
      const [vx, vz] = gedreht(seite * 2.1, 0, this.aufstiegDreh);
      const tx = PASS_OBEN[0] + vx, tz = PASS_OBEN[1] + vz;
      let y = hoehe(tx, tz) - 0.05;
      for (let j = 0; j < 7; j++) {
        const s = 0.95 - j * 0.09;
        tor.push({ x: tx + (hash2(seite, j) - 0.5) * 0.08, y: y + 0.16 * s, z: tz, s, rot: j * 1.7 + seite });
        y += 0.32 * s;
      }
    }
    this.setze(flachstein(11), this.steinMat, tor, true);

    // Der Drachen: Er liegt zerknüllt beim Pfosten auf dem Hügel, bis er erwacht
    const [px, pz] = PFOSTEN;
    const pfosten = new THREE.Mesh(verlauf(zittere(new THREE.CylinderGeometry(0.07, 0.09, 1.5, 7, 2), 0.01, 3).translate(0, 0.7, 0), '#4d3d2e', '#7d654b'), this.holzMat);
    this.stelle(pfosten, px, pz, -0.05);
    this.merke(px, pz, 0.35);
    this.drachenMat = wachMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.drachen = new THREE.Group();
    const dm = new THREE.Mesh(drachenGeo(), this.drachenMat);
    dm.castShadow = true;
    this.drachen.add(dm);
    this.scene.add(this.drachen);
    const schleifen = [schleife('#3c76c9'), schleife('#f2c14a')];
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(schleifen[i % 2], this.drachenMat);
      this.scene.add(m);
      this.schwanz.push(m);
    }
    this.schnur = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3)), new THREE.LineBasicMaterial({ color: '#4a4038' }));
    this.schnur.frustumCulled = false;
    this.scene.add(this.schnur);

    // Schwebende Lichter markieren, was noch schläft
    const marke: Record<string, [number, number, number]> = {
      windschatten: [-13.4, 30.4, 1.9],
      graeser: [3.6, 28.4, 2.0],
      wimpel: [18.4, 16.6, 2.6],
      windraeder: [28.2, 6.4, 2.1],
      schafgarbe: [-22.6, 9.4, 1.8],
      steinmaennchen: [-2.6, -16.6, 1.8],
      wolkenluecke: [-5, -3, 3.2],
      drachen: [21.6, -15.8, 2.2],
      pass: [1.7, -34.6, 2.3],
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

  /** Die Steinmännchen stapeln sich, Stein um Stein */
  private stelleMaennchen(wach: number): void {
    if (Math.abs(wach - this.maennchenStand) < 0.002) return;
    this.maennchenStand = wach;
    const gelegt = this.stelleLose(this.maennchen, this.maennchenMesh, wach, 0.9);
    if (this.maennchenGelegt >= 0) for (let i = this.maennchenGelegt; i < gelegt; i++) this.klaenge.push({ art: 'stein', laut: 0.3 + (i % 4) * 0.06, i: i + 2 });
    this.maennchenGelegt = gelegt;
  }

  private baueFiguren(): void {
    this.kind = baueKind();
    this.scene.add(this.kind.gruppe);
    this.stelleKind();
  }

  private baueFerne(): void {
    this.baueBerge(0, 0, BERGE, -70);
    // Das Wolkenmeer liegt unter der Kante und rund um die Ebene
    const meer = new THREE.Mesh(
      new THREE.PlaneGeometry(1700, 1700, 1, 1).rotateX(-Math.PI / 2),
      eigenMaterial({ uniforms: this.meerWerte, vertexShader: WELT_VS, fragmentShader: MEER_FS }),
    );
    meer.position.y = -24;
    meer.renderOrder = -5;
    this.scene.add(meer);
  }

  private baueLuft(): void {
    const r = this.rnd;
    // Sturmfetzen: graue Schleier, die schnell über die schlafende Ebene jagen
    for (let i = 0; i < (this.mobil ? 10 : 16); i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.schein, transparent: true, opacity: 0, depthWrite: false }));
      const g = 10 + r() * 12;
      s.scale.set(g, g * 0.22, 1);
      this.scene.add(s);
      this.fetzen.push({ s, x: -70 + r() * 140, y: 1 + r() * 3.5, z: -30 + r() * 76, v: 9 + r() * 7 });
    }
    // Was mit dem Wind fliegt: Staub im Sturm, später Samen im goldenen Licht
    const n = this.mobil ? 160 : 320;
    const p = new Float32Array(n * 3), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const z = -32 + r() * 78;
      p.set([-60 + r() * 120, hoehe(0, z) * 0 + 0.4 + r() * 3.2, z], i * 3);
      ph[i] = r() * 6.28;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    this.flug = new THREE.Points(g, eigenMaterial({
      uniforms: { ...this.flugWerte, uTex: { value: this.schein } },
      vertexShader: FLUG_VS,
      fragmentShader: FLUG_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.flug.frustumCulled = false;
    this.scene.add(this.flug);
    // Tiefe Nebelschwaden über dem schlafenden Gras
    this.baueSchwaden(this.mobil ? 7 : 11, () => [-36 + r() * 72, -26 + r() * 70]);
  }

  // ---------- Das Kind ----------

  private kreisOrt(t: number): number[] {
    return [KREIS.x + Math.cos(t) * KREIS.rx, KREIS.z + Math.sin(t) * KREIS.rz];
  }

  /** Setzt das Kind sofort an den Platz, der zu seinem Zustand gehört */
  private stelleKind(): void {
    let p: number[];
    if (this.kindModus === 'pass' || this.kindModus === 'zumPass') p = KIND_PASS;
    else if (this.kindModus === 'steht') p = [11, 15];
    else p = this.kreisOrt(this.kreisT);
    this.kx = p[0];
    this.kz = p[1];
    this.kDreh = this.kindModus === 'pass' ? Math.PI / 2 : this.kindModus === 'steht' ? -Math.PI / 2 : this.kreisT + Math.PI;
    this.kind.gruppe.position.set(this.kx, this.bodenHoehe(this.kx, this.kz), this.kz);
    this.kind.gruppe.rotation.y = this.kDreh;
  }

  /**
   * Das Kind nach n Gesprächen: Bis zum zweiten rennt es im Kreis und kommt zu einem gerannt, wenn man nah ist.
   * Danach steht es still im Wind. Nach dem vierten holt es den Drachen vom Pfosten und wartet damit am Fuss des Passes.
   */
  setzeBegegnung(n: number, fertig: boolean, weich = false): void {
    this.kindAufstieg = false;
    if (fertig) {
      this.kindModus = 'pass';
      this.drachenInHand = true;
      this.passOffen = true;
    } else if (n >= 4) {
      this.kindModus = weich ? 'zumDrachen' : 'pass';
      this.drachenInHand = !weich;
    } else {
      this.kindModus = n >= 2 ? 'steht' : 'kreis';
      this.drachenInHand = false;
    }
    this.kHaelt = this.drachenInHand;
    if (!weich) this.stelleKind();
  }

  private taktKind(dt: number, px: number, pz: number, frei: boolean): void {
    let zx = this.kx, zz = this.kz, v = 0, tempo = 0, vor = 1;
    let blick: number | null = null;
    const zumSpieler = Math.hypot(px - this.kx, pz - this.kz);
    const amOrt = ORTE.some((o) => Math.hypot(px - o.x, pz - o.z) < 2.6);
    const nachSpieler = Math.atan2(px - this.kx, pz - this.kz);
    switch (this.kindModus) {
      case 'kreis': {
        if (frei && !amOrt && zumSpieler < 7) {
          this.kindModus = 'hin';
          break;
        }
        // Es rennt seine Runde. Ist es vom Weg abgekommen, rennt es zuerst zurück.
        const k = this.kreisOrt(this.kreisT);
        if (Math.hypot(k[0] - this.kx, k[1] - this.kz) < 1.2) this.kreisT += (dt * 3.5) / 6.3;
        [zx, zz] = this.kreisOrt(this.kreisT + 0.3);
        v = 3.6;
        tempo = 1;
        break;
      }
      case 'hin': {
        if (!frei || amOrt || zumSpieler > 11) {
          this.kindModus = 'kreis';
          this.kreisT = Math.atan2((this.kz - KREIS.z) / KREIS.rz, (this.kx - KREIS.x) / KREIS.rx);
          break;
        }
        // Vor die Wanderfigur, dort rennt es auf der Stelle
        zx = px + ((this.kx - px) / zumSpieler) * 1.7;
        zz = pz + ((this.kz - pz) / zumSpieler) * 1.7;
        const da = Math.hypot(zx - this.kx, zz - this.kz) < 0.35;
        v = da ? 0 : 3.4;
        tempo = 1;
        vor = da ? 0 : 1;
        blick = nachSpieler;
        break;
      }
      case 'steht': {
        [zx, zz] = [11, 15];
        const weit = Math.hypot(zx - this.kx, zz - this.kz) > 0.3;
        v = weit ? 1.4 : 0;
        tempo = weit ? 0.5 : 0;
        // Es schaut einen an, wenn man nah ist, sonst steht es dem Wind entgegen
        blick = zumSpieler < 9 ? nachSpieler : -Math.PI / 2;
        break;
      }
      case 'zumDrachen': {
        [zx, zz] = [PFOSTEN[0] - 0.7, PFOSTEN[1] + 0.5];
        v = 1.6;
        tempo = 0.5;
        if (Math.hypot(zx - this.kx, zz - this.kz) < 0.2) {
          this.kindModus = 'zumPass';
          this.drachenInHand = true;
          this.kHaelt = true;
        }
        break;
      }
      case 'zumPass': {
        [zx, zz] = KIND_PASS;
        v = 1.5;
        tempo = 0.5;
        if (Math.hypot(zx - this.kx, zz - this.kz) < 0.2) this.kindModus = 'pass';
        break;
      }
      case 'pass': {
        [zx, zz] = KIND_PASS;
        const weit = Math.hypot(zx - this.kx, zz - this.kz) > 0.3;
        v = weit ? 1.5 : 0;
        tempo = weit ? 0.5 : 0;
        // Mit dem Drachen schaut es nach Osten, wo er fliegt. Kommt man nah, dreht es sich halb zu einem.
        blick = zumSpieler < 5 ? misch(Math.PI / 2, nachSpieler, 0.5) : Math.PI / 2;
        break;
      }
    }
    const dx = zx - this.kx, dz = zz - this.kz, d = Math.hypot(dx, dz);
    if (v > 0 && d > 0.05) {
      const s = Math.min(d, v * dt);
      this.kx += (dx / d) * s;
      this.kz += (dz / d) * s;
      this.kDreh = dreheZu(this.kDreh, Math.atan2(dx, dz), dt * 8);
    } else if (blick !== null) this.kDreh = dreheZu(this.kDreh, blick, dt * 4);
    this.kTempo = tempo;
    this.kVor = vor;
    this.kSchritt += dt * (tempo > 0.7 ? 9.5 : tempo > 0 ? 6.5 : 0);
  }

  /** Der Drachen: am Boden zerknüllt, erwacht hoch im Wind, an der Schnur vom Pfosten oder von der Hand des Kindes */
  private taktDrachen(dt: number, zeit: number): void {
    const e = weich(this.wach.drachen);
    const [px, pz] = PFOSTEN, ph = hoehe(px, pz);
    const anker = this.hilfV2;
    if (this.drachenInHand) anker.copy(this.kind.hand);
    else anker.set(px, ph + 1.38, pz);
    // Er fliegt mit dem Wind nach Osten und hoch hinauf und tanzt dabei ein wenig
    const kraft = this.windAn(anker.x, anker.z);
    const flug = this.hilfV.set(anker.x + 10.5 + Math.sin(zeit * 0.31) * 1.2, anker.y + 9.5 + Math.sin(zeit * 0.43) * 1.1 + kraft * 1.6, anker.z + Math.sin(zeit * 0.27) * 2.2);
    if (!this.drachenFrei) {
      this.drachenOrt.copy(flug);
      this.drachenFrei = true;
    }
    this.drachenOrt.lerp(flug, 1 - Math.exp(-dt * 1.3));
    const d = this.drachen;
    d.position.copy(this.drachenOrt);
    d.lookAt(anker);
    d.rotateZ(Math.sin(zeit * 1.3) * 0.25 + Math.sin(zeit * 3.1) * 0.06 * kraft);
    this.hilfQ.copy(d.quaternion);
    this.hilfQ2.setFromEuler(this.hilfE.set(-Math.PI / 2, 0.6, 0.15));
    d.quaternion.slerpQuaternions(this.hilfQ2, this.hilfQ, e);
    d.position.set(px + 0.9, ph + 0.06, pz + 0.4).lerp(this.drachenOrt, e);
    d.position.y += Math.sin(e * Math.PI) * 1.5;
    eigen(this.drachenMat).uImmer.value = e;

    // Der Schwanz weht hinter ihm her, am Boden liegt er ausgestreckt im Gras
    d.updateMatrixWorld();
    const unten = d.localToWorld(this.hilfS.set(0, -0.5, 0));
    this.schwanz.forEach((m, i) => {
      const k = i + 1;
      m.position.set(unten.x + 0.3 * k + Math.sin(zeit * 2.2 - k * 0.7) * 0.06 * k, unten.y - 0.28 * k + Math.sin(zeit * 2.9 - k) * 0.05 * k, unten.z + Math.sin(zeit * 3.1 - k * 0.8) * 0.09 * k);
      const bx = px + 1.4 + 0.3 * k, bz = pz + 0.5 + Math.sin(k) * 0.1;
      m.position.lerp(this.hilfV.set(bx, hoehe(bx, bz) + 0.05, bz), 1 - e);
      m.rotation.set(misch(-Math.PI / 2, Math.sin(zeit * 4 + k) * 0.4, e), 0.3 + Math.sin(zeit * 2.7 + k) * 0.6 * e, 0);
    });

    // Die Schnur hängt in einem flachen Bogen
    const pos = this.schnur.geometry.attributes.position as THREE.BufferAttribute;
    const kx = d.position.x, ky = d.position.y, kz = d.position.z;
    const lang = Math.hypot(kx - anker.x, ky - anker.y, kz - anker.z);
    for (let i = 0; i < 24; i++) {
      const t = i / 23;
      pos.setXYZ(i, misch(anker.x, kx, t), misch(anker.y, ky, t) - lang * 0.07 * 4 * t * (1 - t) * e, misch(anker.z, kz, t));
    }
    pos.needsUpdate = true;
  }

  // ---------- Abschluss: der Weg über den Pass ----------

  /** Beginn des Abschlusses: Das Kind steht mit dem Drachen am Fuss des Passes, das Gras liegt noch über dem Pfad. */
  starteAufstieg(): void {
    this.kindAufstieg = true;
    this.kindModus = 'pass';
    this.drachenInHand = this.kHaelt = true;
    this.passOffen = false;
    this.passKlang = 0;
    this.letztT = 0;
    const [vx, vz] = gedreht(0.9, 1.6, this.aufstiegDreh), f = this.aufstiegWeg[0];
    this.kx = f[0] + vx;
    this.kz = f[1] + vz;
    this.kDreh = this.aufstiegDreh + Math.PI;
    this.stellePass(0);
  }

  /** Ablauf: Der Wind legt sich auf dem Pfad, das Gras biegt sich zur Seite, dann gehen beide hinauf. */
  taktAufstieg(t: number, klang: Klang): void {
    const dt = Math.max(0, Math.min(0.1, t - this.letztT));
    this.letztT = t;
    this.stellePass(glatt(1.2, 7.6, t));
    if (t > 7.6) this.passOffen = true;
    [1.3, 3.5, 5.7].forEach((zp, i) => {
      if (this.passKlang <= i && t > zp) {
        this.passKlang = i + 1;
        klang.boe(0.55 - i * 0.1);
      }
    });
    const { los, oben } = this.aufstiegZeit, phi = this.aufstiegDreh;
    const [sx, sz] = gedreht(1.1, 0, phi), f = this.aufstiegWeg[0], [vx, vz] = gedreht(0.9, 1.6, phi);
    const start = [f[0] + vx, f[1] + vz];
    if (t < los - 0.3) {
      this.kTempo = 0;
      this.kDreh = dreheZu(this.kDreh, phi + Math.PI, dt * 3);
    } else {
      const k = klemme((t - los + 0.3) / (oben - los), 0, 1);
      const weg = [start, ...PASS.slice(3).map((p) => [p[0] + sx, p[1] + sz]), [PASS_OBEN[0] + sx * 1.3, PASS_OBEN[1] + sz * 1.3]];
      const p = aufStrecke(weg, k * (2 - k) * 0.5 + k * 0.5);
      this.kx = p.x;
      this.kz = p.z;
      this.kTempo = k < 1 ? 0.5 : 0;
      this.kDreh = dreheZu(this.kDreh, k < 1 ? p.dreh : phi, dt * (k < 1 ? 6 : 2));
      if (k < 1) this.kSchritt += dt * 6.5;
    }
    this.kVor = 1;
  }

  // ---------- In jedem Bild ----------

  taktFiguren(dt: number, zeit: number, px: number, pz: number, frei: boolean, _geht: boolean, _stakt: boolean): void {
    this.spielerX = px;
    this.spielerZ = pz;
    // Eine Böe erreicht die Wanderfigur: Man hört sie anrollen
    const b = boeBei(px, pz, zeit);
    if (!this.boeDa && b > 0.3) {
      this.boeDa = true;
      const laut = boeBei(px, pz, zeit + 0.35) * misch(1.1, 0.6, this.wach.graeser) * (1 - 0.6 * u.uStill.value.w);
      this.klaenge.push({ art: 'boe', laut });
    } else if (this.boeDa && b < 0.1) this.boeDa = false;

    if (!this.kindAufstieg) this.taktKind(dt, px, pz, frei);
    const g = this.kind.gruppe;
    g.position.set(this.kx, this.bodenHoehe(this.kx, this.kz), this.kz);
    g.rotation.y = this.kDreh;
    this.kind.takt(dt, zeit, this.kTempo, this.kSchritt, this.kVor, this.kHaelt);
    this.taktDrachen(dt, zeit);
  }

  protected taktEigen(dt: number, zeit: number, g: number): void {
    this.zeit = zeit;
    const w = this.wach;
    const gr = weich(w.graeser), wl = weich(w.wolkenluecke);

    // Das Windfeld: schlafend Sturm, erwacht ein Wiegen mit Böen. Hinter der Mauer ist es ruhiger.
    u.uWindFeld.value.set(misch(1.05, 0.26, gr), misch(0.42, 0.6, gr), (1 - gr) * misch(1, 0.6, g), 1);
    u.uSchutz.value.set(MAUER_X, MAUER_VON, MAUER_BIS, misch(0.45, 0.92, weich(w.windschatten)));
    this.windKraft = 0.4 + misch(1.4, 0.35, gr) + 0.8 * boeBei(this.spielerX, this.spielerZ, zeit) * misch(1, 0.7, gr);

    // Wolken ziehen mit dem Wind nach Osten: im Sturm schnell, erwacht gemächlich. Mit der Lücke kommen ihre Schatten.
    const zug = misch(1, 0.3, gr);
    this.himmelZug.uWolkenOrt.value.x -= dt * 0.05 * zug;
    this.himmelZug.uLuecke.value = 0.85 * wl;
    this.wolkenWerte.uWolkenZug.value.x -= dt * misch(10, 4.5, gr) * 0.011;
    this.wolkenWerte.uWolkenSchatten.value = wl * g;
    this.meerWerte.uMeerZug.value.x -= dt * 0.006 * zug;
    // Die Sonne bricht durch die Lücke, der Horizont wird golden
    this.sonne.intensity *= misch(0.72, 1.12, wl);
    this.himmelRosa.uRosaKraft.value = 0.25 + 0.4 * wl;

    // Mauer, Steinmännchen, Schafgarbe, Pass
    this.stelleMauer(w.windschatten);
    this.stelleMaennchen(w.steinmaennchen);
    eigen(this.schafMat).uWachsen.value = Math.max(0.001, weich(w.schafgarbe));
    if (!this.kindAufstieg) this.stellePass(this.passOffen ? 1 : 0);

    // Die Windräder: Schlafend stecken sie fest und zittern, erwacht drehen sie sich mit dem Wind
    const wr = weich(w.windraeder);
    for (const r of this.raeder) {
      const ziel = wr > 0.3 ? 2 + this.windAn(r.x, r.z) * 10 : 0;
      r.v += (ziel - r.v) * Math.min(1, dt * 1.2);
      r.w += r.v * dt;
      r.rad.rotation.z = -r.w + Math.sin(zeit * 23 + r.x) * 0.04 * (1 - wr) * (1 - gr * 0.7);
    }

    // Die Wimpel: Schlafend hängt die Leine durch, erwacht ist sie gespannt und die Wimpel flattern
    const wi = weich(w.wimpel);
    const [ax, az] = STANGE_A, [bx, bz] = STANGE_B;
    const ya = hoehe(ax, az) + 2.85, yb = hoehe(bx, bz) + 2.85, durch = misch(2.35, 0.4, wi);
    const leine = (t: number, v: THREE.Vector3) => v.set(misch(ax, bx, t), misch(ya, yb, t) - durch * 4 * t * (1 - t), misch(az, bz, t));
    const lp = this.leine.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 24; i++) {
      leine(i / 23, this.hilfV);
      lp.setXYZ(i, this.hilfV.x, this.hilfV.y, this.hilfV.z);
    }
    lp.needsUpdate = true;
    for (const f of this.wimpel) {
      leine(f.t, f.g.position);
      const kraft = this.windAn(f.g.position.x, f.g.position.z);
      // Jeder Wimpel ist ein wenig verdreht, so sieht man sie auch, wenn man der Leine entlang schaut
      const dreh = Math.sin(f.p * 3.7) * 0.45 + Math.sin(zeit * 7.3 + f.p) * 0.25 * wi * kraft;
      f.g.rotation.set(0, dreh, misch(0.12 + Math.sin(zeit * 0.9 + f.p) * 0.05, 0.3 + 0.75 * kraft + Math.sin(zeit * 9.1 + f.p) * 0.16 * kraft, wi), 'YXZ');
    }

    // Sturmfetzen jagen über die schlafende Ebene, später kaum noch
    const sturm = (1 - gr) * (1 - 0.6 * g);
    for (const f of this.fetzen) {
      f.x += f.v * dt * misch(0.5, 1, sturm);
      if (f.x > 70) {
        f.x = -70;
        f.z = -30 + this.rnd() * 76;
      }
      f.s.position.set(f.x, Math.max(hoehe(f.x, f.z), -1) + f.y, f.z);
      f.s.material.opacity = 0.2 * sturm * glatt(-70, -55, f.x) * (1 - glatt(55, 70, f.x));
      f.s.material.color.copy(u.uNebelFarbe.value).multiplyScalar(1.12);
    }
    // Staub im Sturm, goldene Samen im Licht
    const fw = this.flugWerte;
    fw.uVersatz.value += dt * misch(14, 2.2, gr);
    fw.uAlpha.value = misch(0.35 * (1 - g), 0.6, gr * g);
    fw.uFarbe.value.setRGB(1, 1, 1).lerp(this.farbe.setRGB(1.5, 1.15, 0.6), gr);
    fw.uGroesse.value = misch(0.035, 0.05, gr);
  }

  entsorge(): void {
    u.uWindFeld.value.w = 0;
    u.uStill.value.w = 0;
    u.uSchutz.value.w = 0;
    u.uSaum.value.y = 0;
    super.entsorge();
  }
}
