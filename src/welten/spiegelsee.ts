// Der Spiegelsee: ein runder See in einer Mulde aus Fels, hoch über dem Flüsterwald. Ein Uferweg führt ganz herum,
// Trittsteine führen zur Insel mit der Weide, im Nordwesten steigt der Felspfad zur Windebene hinauf.
// Der See spiegelt wirklich: Die Szene wird ein zweites Mal von unten gezeichnet. Auf der einfachen Grafikstufe
// ist die Spiegelung nur vorgetäuscht. Über den Himmel ziehen Wolken, die man beim Meditieren antippen kann.
//
// Lage (Norden ist -z): Der See liegt um den Ursprung, sein Ufer etwa 19 m vom Mittelpunkt. Man kommt im Süden
// auf dem Sattel an (z = 30), oben an den Stufen aus dem Flüsterwald. Die Orte stehen in src/stufen/spiegelsee.ts.
// Alle Abstände vom Mittelpunkt sind auf einen kreisrunden See umgerechnet (rho): Das Ufer liegt überall bei 19,
// der Uferweg bei 22.5, der Felsrand beginnt bei etwa 31.

import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { SPIEGELSEE } from '../stufen/spiegelsee';
import { u, wachMaterial, eigen, KOPF, AUSGABE } from '../material';
import { zufall, glatt, misch, klemme, hash2, fbm, faerbe, verlauf, decke, zittere, verbinde, dreheZu } from '../geo';
import { baueFaehrfrau, baueBoot, baueWolkenzaehler, buchZu, type Boot, type Figur, type Zaehler } from '../figuren';
import { Grundwelt, type Stimmung, type Berg } from '../grundwelt';
import {
  WASSER_Y, kurve, abstandLinie, F, bodenZusatz, abstandKarte, nadelbaum, grasbueschel, bluete, NAH_AUS, aufStrecke, laenge, aufWegLage,
  type BodenOpt, type Platz,
} from '../bausteine';
import type { Klang } from '../audio';

const WECKBAR = SPIEGELSEE.weckbar, ORTE = SPIEGELSEE.orte;

// ---------- Lage der Dinge ----------

const SEE_R = 19;
const WEG_R = 22.5;
/** Halbmesser des Ufers in Richtung w (0 = Süden, π/2 = Osten, π = Norden), leicht unregelmässig */
const uferR = (w: number): number => SEE_R * (1 + 0.02 * Math.sin(3 * w + 1.1) + 0.012 * Math.sin(5 * w - 0.6) + 0.006 * Math.sin(8 * w + 2));
/** Abstand vom Mittelpunkt, umgerechnet auf einen kreisrunden See: Das Ufer liegt überall bei 19. */
const rho = (x: number, z: number): number => (Math.hypot(x, z) * SEE_R) / uferR(Math.atan2(x, z));
/** Der Ort in Richtung w im umgerechneten Abstand p */
const ringOrt = (w: number, p: number): number[] => {
  const r = (p * uferR(w)) / SEE_R;
  return [Math.sin(w) * r, Math.cos(w) * r];
};
const winkel = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** Die Insel mit der Weide. Die Krone der Weide neigt sich nach Westen über das Wasser. */
const INSEL = { x: -5.5, z: -3.0 };
const inselAbstand = (x: number, z: number): number => {
  const dx = x - INSEL.x, dz = z - INSEL.z, w = Math.atan2(dx, dz);
  return Math.hypot(dx, dz) * (1 + 0.06 * Math.sin(3 * w + 0.7) + 0.03 * Math.sin(5 * w + 2));
};
const WEIDE = { x: -5.8, z: -3.4 };
const KRONE = { x: -6.9, z: -3.9, r: 3.2, hoch: 5.0 };

/** Die Trittsteine vom Westufer zur Insel */
const TRITT_LINIE = [[-19.6, -4.66], [-8.6, -3.32]];
const TRITT_A = [-18.7, -4.55], TRITT_B = [-9.7, -3.45];
const TRITT_N = 8;
const TRITT_Y = WASSER_Y + 0.2;
const trittOrt = (i: number): number[] => {
  const t = (i + 0.5) / TRITT_N;
  return [misch(TRITT_A[0], TRITT_B[0], t), misch(TRITT_A[1], TRITT_B[1], t)];
};

/** Der Steg der Fährfrau am Südostufer, das Boot daneben */
const W_STEG = 0.52;
const STEG = { wurzel: ringOrt(W_STEG, 20.9), lang: 4.4, breit: 0.75, y: WASSER_Y + 0.62 };
const EINWAERTS = [-Math.sin(W_STEG), -Math.cos(W_STEG)], QUER = [Math.cos(W_STEG), -Math.sin(W_STEG)];
const stegPunkt = (entlang: number, quer: number): number[] => [
  STEG.wurzel[0] + EINWAERTS[0] * entlang + QUER[0] * quer,
  STEG.wurzel[1] + EINWAERTS[1] * entlang + QUER[1] * quer,
];
const BOOT_UFER = stegPunkt(STEG.lang - 1.5, 1.9);
const FRAU_UFER = stegPunkt(-0.7, -1.25);
const BOOT_INSEL = [0.25, -2.6];
const FRAU_INSEL = [-2.3, -3.7];

/** Der Wolkenzähler am Ostufer, sein Stein, und wo er am Fuss des Felspfads wartet */
const ZAEHLER_ORT = ringOrt(1.46, 21.1);
const BUCH_STEIN = ringOrt(1.37, 21.6);
const PAPIER = { x: 16.2, z: 1.6 };

/** Der Felspfad steigt im Nordwesten durch eine Kerbe im Fels hinauf. */
const W_FELS = -2.53;
const FELS = kurve(
  [[24.2, 0], [28, 0.03], [32, -0.02], [36, 0.025], [40, 0], [43.6, -0.02]].map(([p, dw]) => ringOrt(W_FELS + dw, p)),
  5,
);
const FELS_OBEN = ringOrt(W_FELS - 0.025, 45.9);
const FELS_WEG = [...FELS, FELS_OBEN];
const FELS_L = laenge(FELS);
const FELS_N = 18;
const FELS_TRITT = FELS_L / FELS_N;
const ZAEHLER_FUSS = ringOrt(W_FELS - 0.11, 24.0);

/** Wege: der Uferweg rundum, vom Sattel herunter und zum Fuss des Felspfads */
const WEG_SUED = kurve([[0.6, 32.6], [0.55, 29], [0.35, 26], ringOrt(0, WEG_R)], 5);
const WEG_FELS = [ringOrt(W_FELS, WEG_R), FELS[0]];
const wegAbstand = (x: number, z: number): number => {
  const p = rho(x, z);
  if (p < 17 || p > 36) return 99;
  return Math.min(Math.abs(p - WEG_R), abstandLinie(x, z, WEG_SUED), abstandLinie(x, z, WEG_FELS));
};

/** Wohin man beim Meditieren schaut: auf den See, auf der Insel unter der Weide hindurch nach Norden zum Gipfel */
const blickZiel = (x: number, z: number): [number, number] => (inselAbstand(x, z) < 4.5 ? [2, -40] : [0, -1.5]);

/** Hinter den Orten der Stille steht beim Meditieren die Kamera. Dort steht weder Baum noch grosser Fels. */
function imMeditationsBlick(x: number, z: number): boolean {
  for (const o of ORTE) {
    const [zx, zz] = blickZiel(o.x, o.z), dx = o.x - zx, dz = o.z - zz, l = Math.hypot(dx, dz);
    if (abstandLinie(x, z, [[o.x, o.z], [o.x + (dx / l) * 12, o.z + (dz / l) * 12]]) < 4.5) return true;
  }
  return false;
}

// ---------- Gelände ----------

/** Höhe des Felsrands in Richtung w: rundum Fels, im Süden der Sattel, im Norden etwas tiefer, im Nordwesten die Kerbe */
function randHoehe(w: number): number {
  const sued = Math.exp(-((winkel(w, 0) / 0.34) ** 2));
  const nord = Math.exp(-((winkel(w, Math.PI) / 0.55) ** 2));
  const kerbe = Math.exp(-((winkel(w, W_FELS) / 0.2) ** 2));
  return (12.5 + 2.4 * Math.sin(2 * w + 0.5) + 1.6 * Math.sin(5 * w + 1.3) + 0.8 * Math.sin(9 * w + 0.4)) * (1 - 0.86 * sued) * (1 - 0.25 * nord) * (1 - 0.3 * kerbe);
}

/** Gelände ohne Insel und Kerbe: Seegrund, Kiesufer, Uferweg, Wiese, Felsrand und dahinter der Abhang */
function land(x: number, z: number): number {
  const w = Math.atan2(x, z), p = rho(x, z);
  if (p < SEE_R) {
    const t = p / SEE_R, q = 1 - t * t;
    return WASSER_Y - 3.5 * q * (0.4 + 0.6 * q) + 0.12 * Math.sin(x * 0.5 + 1) * Math.cos(z * 0.43) * (1 - q);
  }
  const s = p - SEE_R;
  const sued = Math.exp(-((winkel(w, 0) / 0.34) ** 2));
  let h = WASSER_Y + 0.8 * glatt(0, 2.8, s) + 0.07 * s + 1.1 * glatt(4.5, 13, s);
  // Die Wiese wellt sich sanft, auf dem Uferweg kaum
  h += (Math.sin(x * 0.27 + 0.4) * Math.cos(z * 0.23 + 1.2) * 0.45 + Math.sin(x * 0.61 - z * 0.47) * 0.15) * glatt(4.2, 8, s);
  // Der Rand aus Fels, mit Buckeln und Absätzen
  h += randHoehe(w) * Math.pow(glatt(12, 27, s), 1.25);
  h += (fbm(x * 0.09 + 3.1, z * 0.09 - 1.7) - 0.5) * 5 * glatt(13, 22, s) * (1 - sued * 0.7);
  // Draussen fällt das Gelände ab, im Süden hinunter zum Wald
  h -= Math.max(0, s - 29) * 0.35 + sued * Math.max(0, s - 12.5) * 0.42;
  return h;
}

const H_FUSS = land(FELS[0][0], FELS[0][1]);
const H_OBEN = 8.4;
/** Höhe der Rampe in der Kerbe, s Meter vom Fuss */
const rampe = (s: number): number => {
  const f = klemme(s / FELS_L, 0, 1);
  return H_FUSS + (H_OBEN - H_FUSS) * (0.75 * f + 0.25 * f * f * (3 - 2 * f));
};

export function hoehe(x: number, z: number): number {
  let h = land(x, z);
  // Die Insel: ein flacher Rücken mit Kies am Rand
  const di = inselAbstand(x, z);
  if (di < 10) h = Math.max(h, 0.55 - 0.05 * di - 4.3 * glatt(2.6, 7.6, di) + 0.05 * Math.sin(x * 1.3 + z));
  // Die Kerbe des Felspfads: eine Rampe zwischen Felswänden
  if (x < -3 && z < -8) {
    const k = aufWegLage(FELS_WEG, x, z);
    if (k.d < 8.6) h = misch(h, rampe(k.s), 1 - glatt(2.2, 8.4, k.d));
  }
  return h;
}

// ---------- Farben ----------

const SEEGRUND = F('#56605f'), SEEGRUND_HELL = F('#948d7c'), KIES = F('#a9a497'), SAND = F('#c0b9a4');
const WIESE = F('#668a58'), WIESE_HELL = F('#9cb179'), WIESE_SILBER = F('#8ea592');
const FELS_HELL = F('#8d939d'), FELS_DUNKEL = F('#545a64'), FLECHTE = F('#a5a083'), SCHNEE = F('#eef1f5'), GEROELL = F('#9d9b94');
const TEMP = new THREE.Color();

function bodenFarbe(x: number, z: number, h: number, steil: number, c: THREE.Color): THREE.Color {
  const p = rho(x, z), s = p - SEE_R;
  const n = fbm(x * 0.11 + 3.3, z * 0.11 - 1.1), m = fbm(x * 0.37 - 7.7, z * 0.37 + 2.2);
  c.copy(WIESE).lerp(WIESE_HELL, glatt(0.35, 0.7, m) * 0.7).lerp(WIESE_SILBER, glatt(0.45, 0.75, n) * 0.5);
  // Kies am Ufer. Auf der Insel wächst Gras bis nahe ans Wasser.
  const di = inselAbstand(x, z);
  const ufer = di < 6 ? glatt(2.9, 3.7, di) : 1 - glatt(1.4, 3.0, s + (n - 0.5) * 1.2);
  c.lerp(KIES, ufer).lerp(SAND, ufer * glatt(0.4, 0.7, m) * 0.5);
  // Am Fuss des Rands liegt Geröll, an steilen Stellen und oben steht Fels
  c.lerp(GEROELL, glatt(10.5, 13.5, s) * 0.6 * (1 - glatt(0.12, 0.3, steil)));
  const fels = Math.max(glatt(0.3, 0.52, steil + (n - 0.5) * 0.2), glatt(14, 18, s) * glatt(0.14, 0.3, steil));
  c.lerp(TEMP.copy(FELS_DUNKEL).lerp(FELS_HELL, glatt(0.3, 0.75, m)), fels);
  c.lerp(FLECHTE, fels * glatt(0.6, 0.8, n) * 0.4);
  // Schnee in flachen, hohen Mulden
  c.lerp(SCHNEE, glatt(11, 14, h + (n - 0.5) * 4) * glatt(0.5, 0.72, m) * (1 - glatt(0.2, 0.4, steil)) * 0.85);
  // Unter Wasser: heller Kies am Rand, in der Tiefe dunkler Grund
  if (h < WASSER_Y + 0.05) c.copy(SEEGRUND_HELL).lerp(SEEGRUND, glatt(WASSER_Y - 0.1, WASSER_Y - 2.6, h)).multiplyScalar(0.85 + 0.3 * m);
  return c;
}

// Stimmung: schlafend grau und windig, erwacht silberblau, weiss und mit einem blassen Rosa am Horizont
const STIMMUNG: Stimmung = {
  nebel: [F('#7b838e'), F('#c8d2df')],
  dunst: [F('#949ba5'), new THREE.Color(1.3, 1.1, 1.06)],
  sonne: [F('#c4ccd6'), F('#fff1df')],
  himmel: [F('#a2aab5'), F('#bfd3ea')],
  boden: [F('#5f646b'), F('#7f8b7c')],
  gegen: [F('#8f98a4'), F('#b9c9de')],
  dichte: [0.034, 0.0085],
  sonneKraft: [0.75, 3.0],
  schatten: [0.5, 0.85],
  himmelKraft: [2.2, 1.85],
  gegenKraft: [0.45, 0.7],
};

const MITTE = new THREE.Vector3(0, 1, 0);
/** Die Sonne steht hier im Südwesten, hinter dem, der nach Norden auf den See und den Gipfel schaut. */
const SONNE = new THREE.Vector3(-0.3, 0.5, 0.81);

/** Von hier oben sieht man den Gipfel näher. Die Berge fussen tief unten in den Tälern. */
const BERGE: Berg[] = [
  [10, -320, 190, 260], [-190, -300, 150, 170], [210, -290, 160, 180], [-330, -150, 150, 150], [340, -140, 160, 165],
  [-360, 60, 160, 150], [370, 80, 150, 160], [-300, 250, 160, 150], [290, 270, 150, 155], [-60, 360, 170, 140], [120, 380, 160, 150],
];

// ---------- Schattierungen ----------

const BODEN: BodenOpt = { name: 'seeboden', von: [-52, -52], groesse: [104, 104], bett: '#6f6a5c', wegRand: '#8a876e', weg: '#bdb294', kiesel: '#a29a88' };

const SPIEGEL_VS = /* glsl */ `
uniform mat4 textureMatrix;
varying vec3 vWelt;
varying vec4 vSpiegel;
void main() {
  vSpiegel = textureMatrix * vec4(position, 1.0);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWelt = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

/**
 * Das Wasser des Spiegelsees. uWind: 1 = aufgewühlt, 0 = glatt. uKlar: Grund scheint durch. uSpiegel: der See wird zum Spiegel.
 * uEcht: 1, wenn das zweite Bild von unten da ist, sonst wird die Spiegelung vorgetäuscht (Himmel und ein dunkler Felsrand).
 */
const SPIEGEL_FS = /* glsl */ `
uniform float uZeit;
uniform sampler2D uTiefe;
uniform sampler2D tDiffuse;
uniform float uEcht;
uniform float uWind;
uniform float uKlar;
uniform float uSpiegel;
varying vec3 vWelt;
varying vec4 vSpiegel;
${KOPF}
const mat2 W1 = mat2(0.42, -0.27, 0.2, 1.15);
const mat2 W2 = mat2(1.2, 0.8, -0.55, 2.9);
const mat2 W3 = mat2(3.1, 2.2, -2.6, 4.3);
void main() {
  vec2 p = vWelt.xz;
  float boden = texture2D(uTiefe, p / 52.0 + 0.5).r * 6.0 - 5.0;
  float tiefe = max(${WASSER_Y.toFixed(2)} - boden, 0.0);
  float w = wachAn(p);
  vec3 v = vWelt - cameraPosition;
  float d = length(v);
  v /= d;
  float t = uZeit;
  float ruhe = 1.0 / (1.0 + d * 0.03);
  // Wind macht kurze, unruhige Wellen. Ohne Wind atmet die Fläche nur langsam, mit kleinen Böen hier und dort.
  float tempo = mix(0.35, 1.0, uWind);
  vec3 wa = weichRausch(W1 * p * 1.3 + vec2(t * 0.1, t * 0.3) * tempo);
  vec3 wb = weichRausch(W2 * p * 1.3 + vec2(-t * 0.16, t * 0.5) * tempo);
  vec3 wc = weichRausch(W3 * p * 1.4 + vec2(t * 0.6, -t * 0.4) * tempo);
  vec2 gef = wa.yz * W1 + 0.5 * (wb.yz * W2);
  vec2 fein = wc.yz * W3 * ruhe;
  float boe = smoothstep(0.5, 0.85, weich(p * 0.07 + vec2(t * 0.05, -t * 0.03)));
  float kraus = mix(0.0035 + 0.01 * boe, 0.06, uWind);
  vec2 neig = (gef * 0.6 + (0.15 + 0.85 * uWind) * 0.25 * fein) * kraus * ruhe;
  vec3 n = normalize(vec3(-neig.x, 1.0, -neig.y));
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(-v, n), 0.0), 5.0);

  // Spiegelbild, vorgetäuscht: Himmel, darunter der Felsrand der Mulde
  vec3 r = reflect(v, n);
  r.y = abs(r.y) + 0.01;
  r = normalize(r);
  vec3 spiegel = himmelGrund(r);
  vec2 q = normalize(r.xz + vec2(1e-5));
  float pq = dot(p, q);
  float s = -pq + sqrt(max(pq * pq - dot(p, p) + 1936.0, 0.0));
  float hoch = s * r.y / max(length(r.xz), 1e-3);
  vec2 treffer = p + s * q;
  float wr = atan(treffer.x, treffer.y);
  float rand = (12.5 + 2.4 * sin(2.0 * wr + 0.5) + 1.6 * sin(5.0 * wr + 1.3)) * (1.0 - 0.86 * exp(-wr * wr / 0.115)) + 0.5;
  float imRand = 1.0 - smoothstep(rand * 0.8, rand, hoch);
  vec3 fels = mix(vec3(0.15, 0.16, 0.19), vec3(0.4, 0.43, 0.47), uGlobal);
  spiegel = mix(spiegel, mix(fels, spiegel, 0.25), imRand);
  // Spiegelbild, echt: das zweite Bild, von den Wellen ein wenig verzogen
  vec2 suv = vSpiegel.xy / vSpiegel.w + neig * 0.9;
  spiegel = mix(spiegel, texture2D(tDiffuse, suv).rgb, uEcht);

  vec3 flach = mix(vec3(0.17, 0.19, 0.22), vec3(0.14, 0.33, 0.37), w);
  vec3 tiefFarbe = mix(vec3(0.05, 0.065, 0.085), vec3(0.02, 0.1, 0.16), w);
  vec3 c = mix(flach, tiefFarbe, smoothstep(0.0, 2.2, tiefe));
  // Trübes Wasser liegt unter einem milchig grauen Schleier
  c = mix(c, vec3(0.3, 0.32, 0.35) * mix(0.8, 1.1, uGlobal), (1.0 - uKlar) * 0.6);
  // Wie stark der See spiegelt: matt, solange Wind ist, ganz zum Spiegel geworden mit «Der Spiegel»
  float kraft = mix(fres * mix(0.45, 1.0, 1.0 - uWind), 0.42 + 0.58 * fres, uSpiegel);
  c = mix(c, spiegel, kraft);
  // Sonnenglanz: viele Funken auf den Wellen. Auf glatter Fläche spiegelt sich die Sonne selbst.
  vec2 funken = neig * 1.3 + fein * (0.02 * ruhe) * uWind;
  vec3 nf = normalize(vec3(-funken.x, 1.0, -funken.y));
  float sonne = max(dot(reflect(v, nf), uSonne), 0.0);
  float glanz = (pow(sonne, 900.0) + pow(sonne, 90.0) * 0.04) * mix(0.25, 1.0, uWind) * (1.0 - uEcht * 0.7);
  c += mix(vec3(0.2, 0.21, 0.23), vec3(5.0, 3.9, 2.6), uGlobal) * glanz;
  // Ein feiner heller Saum, wo das Wasser ans Ufer läuft
  float welle = weich(p * 2.4 + vec2(t * 0.2, -t * 0.15));
  float saum = (1.0 - smoothstep(0.03, 0.16, tiefe + (welle - 0.5) * 0.08)) * smoothstep(0.0, 0.025, tiefe);
  c = mix(c, mix(vec3(0.38, 0.4, 0.44), vec3(0.92, 0.95, 0.96), max(w, uGlobal)), saum * mix(0.25, 0.5, uWind));
  // Klares Wasser lässt am Ufer den Grund durchscheinen
  float durch = uKlar * (1.0 - smoothstep(0.15, 2.4, tiefe)) * (1.0 - kraft * 0.85);
  float alpha = smoothstep(0.0, 0.06, tiefe) * mix(1.0, 0.3, durch);
  gl_FragColor = vec4(nebel(c, vWelt, w, 1.0), alpha);
  ${AUSGABE}
}`;

// ---------- Körper ----------

/** Felsbrocken aus dem Rand: kantig, blaugrau, oben Flechten */
function felsbrocken(saat: number): THREE.BufferGeometry {
  const g = zittere(new THREE.IcosahedronGeometry(0.7, 1), 0.17, saat);
  g.scale(1, 0.75, 0.9);
  return decke(verlauf(g, '#4a505a', '#878d97'), '#9c997b', 0.8, 0.45);
}

/** Ein Schilfbüschel: dünne Halme, die sich nach aussen biegen, dazu zwei Kolben */
function schilf(saat: number): THREE.BufferGeometry {
  const r = zufall(saat * 13 + 5);
  const pos: number[] = [], col: number[] = [], nor: number[] = [];
  const unten = F('#4b5b39'), oben = F('#a6b374'), c = new THREE.Color();
  for (let k = 0; k < 9; k++) {
    const w = r() * Math.PI * 2, hoch = 1.15 + r() * 0.8, breit = 0.028 + r() * 0.016, bieg = 0.12 + r() * 0.3;
    const ca = Math.cos(w), sa = Math.sin(w), d0 = r() * 0.12;
    const n = 5;
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const punkt = (t: number, seite: number): number[] => {
        const b = breit * (1 - t * 0.9) * seite, aus = d0 + bieg * t * t;
        return [ca * aus - sa * b, hoch * t, sa * aus + ca * b];
      };
      const e = [punkt(t0, -1), punkt(t0, 1), punkt(t1, -1), punkt(t1, 1)];
      for (const j of [0, 1, 3, 0, 3, 2]) {
        pos.push(...e[j]);
        c.copy(unten).lerp(oben, j < 2 ? t0 : t1);
        col.push(c.r, c.g, c.b);
        nor.push(0, 1, 0);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const kolben: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 2; k++) {
    const w = r() * Math.PI * 2, d = 0.05 + r() * 0.06, hoch = 1.3 + r() * 0.4;
    kolben.push(faerbe(new THREE.CylinderGeometry(0.008, 0.01, hoch, 4).translate(Math.cos(w) * d, hoch / 2, Math.sin(w) * d), '#7d8a55'));
    kolben.push(verlauf(new THREE.CapsuleGeometry(0.035, 0.16, 3, 6).translate(Math.cos(w) * d, hoch - 0.06, Math.sin(w) * d), '#5a3b26', '#7a5234'));
  }
  return verbinde([g, ...kolben]);
}

/** Seerosenblatt: eine flache Scheibe mit einer Kerbe */
function seerosenblatt(): THREE.BufferGeometry {
  const g = new THREE.CircleGeometry(0.42, 18, 0.3, Math.PI * 2 - 0.3).rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), a = F('#2f5b33'), b = F('#5f8c47'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    c.copy(a).lerp(b, Math.hypot(p.getX(i), p.getZ(i)) / 0.42);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Seerose: zwei Kränze aus spitzen Blütenblättern, weiss mit rosa Spitzen, in der Mitte gelb */
function seerose(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], nor: number[] = [];
  const weiss = F('#fbf8f4'), rosa = F('#f2bcc8'), c = new THREE.Color();
  const kranz = (n: number, lang: number, auf: number, dreh: number, y0: number) => {
    for (let k = 0; k < n; k++) {
      const w = (k / n) * Math.PI * 2 + dreh, ca = Math.cos(w), sa = Math.sin(w);
      const quer = 0.05;
      const fuss = [ca * 0.03, y0, sa * 0.03], spitze = [ca * lang * Math.cos(auf), y0 + lang * Math.sin(auf), sa * lang * Math.cos(auf)];
      const mitte = (seite: number) => [ca * lang * 0.5 * Math.cos(auf) - sa * quer * seite, y0 + lang * 0.5 * Math.sin(auf) - 0.01, sa * lang * 0.5 * Math.cos(auf) + ca * quer * seite];
      const ecken = [fuss, mitte(-1), spitze, fuss, spitze, mitte(1)];
      ecken.forEach((e, i) => {
        pos.push(...e);
        c.copy(weiss).lerp(rosa, i === 2 || i === 4 ? 0.8 : 0);
        col.push(c.r, c.g, c.b);
        nor.push(0, 1, 0);
      });
    }
  };
  kranz(8, 0.17, 0.35, 0, 0.0);
  kranz(8, 0.13, 0.75, 0.4, 0.02);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return verbinde([g, faerbe(new THREE.CylinderGeometry(0.035, 0.045, 0.05, 8).translate(0, 0.04, 0), '#f1cf55')]);
}

/** Ein Papierschiffchen, gefaltet aus einer Buchseite */
function papierschiff(): THREE.BufferGeometry {
  const p = [
    // zwei Seiten des Rumpfs
    -0.16, 0.06, 0, 0.16, 0.06, 0, 0.1, 0, 0.05, -0.16, 0.06, 0, 0.1, 0, 0.05, -0.1, 0, 0.05,
    -0.16, 0.06, 0, -0.1, 0, -0.05, 0.1, 0, -0.05, -0.16, 0.06, 0, 0.1, 0, -0.05, 0.16, 0.06, 0,
    // das Segel in der Mitte
    -0.07, 0.06, 0, 0.07, 0.06, 0, 0, 0.17, 0,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return faerbe(g, '#f4efe2');
}

/** Ein weiches Wolkenbild: unten eine Reihe breiter Ballen, darüber Kuppen. Oben hell, unten bläulich grau. */
function wolkenBild(saat: number): THREE.CanvasTexture {
  const leinwand = document.createElement('canvas');
  leinwand.width = 256;
  leinwand.height = 128;
  const g = leinwand.getContext('2d')!;
  const r = zufall(saat);
  const ballen: number[][] = [];
  for (let i = 0; i < 7; i++) ballen.push([40 + i * 29 + (r() - 0.5) * 10, 82 + (r() - 0.5) * 6, 22 + r() * 10]);
  for (let i = 0; i < 5; i++) ballen.push([70 + i * 29 + (r() - 0.5) * 16, 62 - r() * 12, 20 + r() * 14]);
  for (let i = 0; i < 2; i++) ballen.push([100 + i * 52 + (r() - 0.5) * 20, 44 - r() * 8, 18 + r() * 10]);
  for (const [x, y, rad] of ballen) {
    const v = g.createRadialGradient(x, y, 0, x, y, rad);
    v.addColorStop(0, 'rgba(255,255,255,0.95)');
    v.addColorStop(0.55, 'rgba(255,255,255,0.7)');
    v.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = v;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  // Unten flach und weich abgeschnitten
  g.globalCompositeOperation = 'destination-out';
  const b = g.createLinearGradient(0, 84, 0, 104);
  b.addColorStop(0, 'rgba(0,0,0,0)');
  b.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = b;
  g.fillRect(0, 84, 256, 44);
  // Schattierung
  g.globalCompositeOperation = 'source-atop';
  const s = g.createLinearGradient(0, 20, 0, 100);
  s.addColorStop(0, '#ffffff');
  s.addColorStop(0.55, '#f0f2f6');
  s.addColorStop(1, '#aab3c3');
  g.fillStyle = s;
  g.fillRect(0, 0, 256, 128);
  const t = new THREE.CanvasTexture(leinwand);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- Der See ----------

interface Wolke {
  koerper: THREE.Sprite;
  rand: THREE.Sprite;
  x: number;
  y: number;
  z: number;
  v: number;
  breit: number;
  /** 0 bis 1: blendet ein und aus */
  sicht: number;
  /** Sekunden seit dem Antippen, kleiner als 0 = nicht angetippt */
  loesen: number;
  /** Sekunden, bis sie wieder auftaucht */
  pause: number;
}

interface Libelle {
  g: THREE.Group;
  x: number;
  z: number;
  h: number;
  p: number;
  v: number;
  dreh: number;
}

interface FelsTritt {
  fest: THREE.Matrix4;
  lose: { x: number; y: number; z: number; e: THREE.Euler };
  y: number;
}

export class Spiegelsee extends Grundwelt {
  boot!: Boot;
  faehrfrau!: Figur;
  zaehler!: Zaehler;
  gelaende!: THREE.Mesh;
  /** Ob die Fährfrau gerade an der Insel liegt */
  faehreAufInsel = false;
  /** Der Weg die Felsstufen hinauf, vom Fuss bis oben, und wie er gedreht ist (0 = genau nach Norden) */
  aufstiegWeg: number[][] = [FELS[0], ...FELS.slice(1), FELS_OBEN];
  aufstiegDreh = Math.atan2(-(FELS_OBEN[0] - FELS[0][0]), -(FELS_OBEN[1] - FELS[0][1]));
  aufstiegZeit = { los: 9.4, oben: 23 };

  private see!: Reflector;
  private seeWerte = { uEcht: { value: 0 }, uWind: { value: 1 }, uKlar: { value: 0 }, uSpiegel: { value: 0 } };
  /** Anteil der Bildgrösse für das Spiegelbild, 0 = vorgetäuscht */
  private spiegelAnteil = 0.5;
  private spiegelGeht: boolean | null = null;
  private ohneSpiegel: THREE.Object3D[] = [];
  private gitter = new Map<number, number[][]>();
  private schilfMesh!: THREE.InstancedMesh;
  private schilfTeile: { x: number; y: number; z: number; s: number; rot: number; neig: number }[] = [];
  private schilfStand = -1;
  private schilfMat!: THREE.Material;
  private bluetenMat!: THREE.Material;
  private libellen: Libelle[] = [];
  private tritte!: THREE.InstancedMesh;
  private trittStand = -1;
  private weideMat!: THREE.Material;
  private felsTritte: FelsTritt[] = [];
  private felsMesh!: THREE.InstancedMesh;
  /** Wie viele Felsstufen liegen (für den Weg hinauf) */
  private gelegt = 0;
  private wolken: Wolke[] = [];
  private glitzer!: THREE.Points;
  private papier!: THREE.Mesh;
  private buch!: THREE.Mesh;
  private zeit = 0;
  private hilfM = new THREE.Matrix4();
  private hilfQ = new THREE.Quaternion();
  private hilfV = new THREE.Vector3();
  private hilfS = new THREE.Vector3();
  private hilfE = new THREE.Euler();
  private bild = new THREE.Vector2();
  // Der Wolkenzähler: wohin er gerade geht
  private zaehlerWeg: number[][] | null = null;
  private zaehlerS = 0;
  private zaehlerGeht = false;
  private zaehlerSchritt = 0;
  private zaehlerBlick = 0;

  constructor(mobil: boolean) {
    super(mobil, WECKBAR, ORTE, STIMMUNG);
    this.ankunft = { x: 0.5, z: 28.2, dreh: Math.PI, blick: 0 };
    this.startBlick = { ort: new THREE.Vector3(1.5, 7.5, 40), blick: new THREE.Vector3(0, 2.5, -14), schwenk: 4 };
    this.uebergaenge = [
      { x: 0.6, z: 31.0, ziel: 'fluesterwald', text: 'Hinunter in den Flüsterwald' },
      { x: FELS_OBEN[0], z: FELS_OBEN[1], ziel: 'windebene', text: 'Hinauf zur Windebene' },
    ];
    this.kameraRand = 0.3;
    this.schwadenRest = 0.12;
    this.baueLicht(MITTE, SONNE);
    this.baueHimmel();
    this.himmelRosa.uRosa.value.set('#f4c7cb');
    this.himmelRosa.uRosaKraft.value = 0.5;
    this.baueGelaende();
    this.baueWasser();
    this.bauePflanzen();
    this.baueOrte();
    this.baueWeckbares();
    this.baueFiguren();
    this.baueFerne();
    this.baueWolken();
    this.baueLuft();
    this.baueZeiger();
    this.ohneSpiegel.push(this.atemRing, this.zielRing, this.blumen, this.blumenStiele);
  }

  hoehe(x: number, z: number): number {
    return hoehe(x, z);
  }

  get begegnung(): THREE.Group {
    return this.zaehler.gruppe;
  }

  private aufSteg(x: number, z: number, rand: number): boolean {
    const dx = x - STEG.wurzel[0], dz = z - STEG.wurzel[1];
    const entlang = dx * EINWAERTS[0] + dz * EINWAERTS[1], quer = dx * QUER[0] + dz * QUER[1];
    return entlang > -0.3 && entlang < STEG.lang - rand && Math.abs(quer) < STEG.breit - rand;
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
    if (this.aufSteg(x, z, -0.05)) return STEG.y;
    if (this.wachZiel.trittsteine && aufWegLage(TRITT_LINIE, x, z).d < 0.66) return TRITT_Y + 0.02;
    if (this.gelegt > 0) {
      const a = aufWegLage(FELS, x, z);
      if (a.d < 1.1) {
        const i = Math.floor(a.s / FELS_TRITT - 0.5);
        if (i >= 0 && i < this.gelegt) return this.felsTritte[i].y + 0.17;
      }
    }
    return this.platte(x, z);
  }

  begehbar(x: number, z: number): boolean {
    if (this.aufSteg(x, z, 0.14)) return true;
    // Die Insel
    if (inselAbstand(x, z) < 3.6) return Math.hypot(x - WEIDE.x, z - WEIDE.z) > 0.6;
    if (this.wachZiel.trittsteine && aufWegLage(TRITT_LINIE, x, z).d < 0.6) return true;
    // Die Felsstufen hinauf und die Aussicht oben
    if (this.gelegt >= FELS_N && (aufWegLage(FELS, x, z).d < 0.95 || Math.hypot(x - FELS_OBEN[0], z - FELS_OBEN[1]) < 2.4)) return true;
    const p = rho(x, z);
    if (p < SEE_R + 0.45 || hoehe(x, z) < WASSER_Y + 0.12) return false;
    // Im Süden bis auf den Sattel, sonst bleibt man in der Wiese unterhalb der Felsen
    const sued = Math.abs(winkel(Math.atan2(x, z), 0)) < 0.16;
    if (p > (sued ? 31.4 : 32)) return false;
    return !this.imWeg(x, z);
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

  /** Wer von der Windebene herunterkommt, steht oben auf dem Felspfad und schaut auf den See hinab. */
  ankunftVon(id: string): { x: number; z: number; dreh: number; blick: number } | null {
    if (id !== 'windebene') return null;
    const p = aufStrecke(FELS_WEG, 0.84);
    return { x: p.x, z: p.z, dreh: p.dreh + Math.PI, blick: p.dreh };
  }

  meditationsBlick(x: number, z: number): { ziel: [number, number] | null; abstand: number; hoehe: number; blick: number } {
    // Über die Figur hinweg auf den See und den Himmel, auf der Insel unter der Weide hindurch nach Norden.
    return { ziel: blickZiel(x, z), abstand: 8.6, hoehe: 3.2, blick: 1.8 };
  }

  setzeQualitaet(stufe: number): void {
    super.setzeQualitaet(stufe);
    this.spiegelAnteil = [0, 0.35, 0.5][stufe];
  }

  // ---------- Aufbau ----------

  private baueGelaende(): void {
    const NW = this.mobil ? 168 : 240, NR = this.mobil ? 100 : 140;
    // Ringe um den Mittelpunkt: grob auf dem Seegrund, fein vom Ufer bis über den Felsrand, grob in der Ferne
    const radius = (t: number): number => {
      if (t < 0.12) return 0.4 + (t / 0.12) * 11.6;
      if (t < 0.82) return 12 + ((t - 0.12) / 0.7) * 40;
      const k = (t - 0.82) / 0.18;
      return 52 + k * 20 + k * k * 98;
    };
    const pos = new Float32Array((NR + 1) * NW * 3), idx: number[] = [];
    for (let i = 0; i <= NR; i++) {
      const r = radius(i / NR);
      for (let j = 0; j < NW; j++) {
        const w = (j / NW) * Math.PI * 2, x = Math.sin(w) * r, z = Math.cos(w) * r;
        pos.set([x, hoehe(x, z), z], (i * NW + j) * 3);
      }
    }
    for (let i = 0; i < NR; i++) {
      for (let j = 0; j < NW; j++) {
        const a = i * NW + j, b = i * NW + ((j + 1) % NW), c = (i + 1) * NW + j, d = (i + 1) * NW + ((j + 1) % NW);
        idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const p = geo.attributes.position, nor = geo.attributes.normal, farben = new Float32Array(p.count * 3), c = this.farbe;
    for (let i = 0; i < p.count; i++) {
      bodenFarbe(p.getX(i), p.getZ(i), p.getY(i), 1 - nor.getY(i), c);
      farben.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(farben, 3));
    const karte = abstandKarte(BODEN.von, BODEN.groesse, wegAbstand, () => 99);
    this.texturen.push(karte);
    this.gelaende = new THREE.Mesh(geo, wachMaterial({ vertexColors: true, detail: 1, zusatz: bodenZusatz(karte, BODEN) }));
    this.gelaende.receiveShadow = true;
    this.scene.add(this.gelaende);
    this.klickbar.push(this.gelaende);
  }

  private baueWasser(): void {
    // Tiefenkarte des Sees
    const k = 256, daten = new Uint8Array(k * k);
    for (let j = 0; j < k; j++) {
      for (let i = 0; i < k; i++) {
        const x = -26 + ((i + 0.5) / k) * 52, z = -26 + ((j + 0.5) / k) * 52;
        daten[j * k + i] = klemme(((hoehe(x, z) + 5) / 6) * 255, 0, 255);
      }
    }
    const tiefe = new THREE.DataTexture(daten, k, k, THREE.RedFormat);
    tiefe.magFilter = tiefe.minFilter = THREE.LinearFilter;
    tiefe.needsUpdate = true;
    this.texturen.push(tiefe);

    // Die Wasserfläche spiegelt die Szene: Vor jedem Bild wird sie einmal von unten gezeichnet
    this.see = new Reflector(new THREE.CircleGeometry(23.5, 120), {
      textureWidth: 256,
      textureHeight: 256,
      multisample: 0,
      shader: {
        name: 'Spiegelsee',
        uniforms: { tDiffuse: { value: null }, color: { value: null }, textureMatrix: { value: null } },
        vertexShader: SPIEGEL_VS,
        fragmentShader: SPIEGEL_FS,
      },
    });
    const mat = this.see.material as THREE.ShaderMaterial;
    Object.assign(mat.uniforms, u, this.seeWerte, { uTiefe: { value: tiefe } });
    mat.transparent = true;
    mat.depthWrite = false;
    this.see.rotation.x = -Math.PI / 2;
    this.see.position.y = WASSER_Y;
    this.see.renderOrder = -2;
    const spiegeln = this.see.onBeforeRender;
    const sichtbar: boolean[] = [];
    this.see.onBeforeRender = (renderer, scene, kamera, geometrie, material, gruppe) => {
      this.seeWerte.uEcht.value = 0;
      if (this.spiegelAnteil <= 0) return;
      if (this.spiegelGeht === null) {
        this.spiegelGeht = renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
      }
      if (!this.spiegelGeht) return;
      renderer.getDrawingBufferSize(this.bild);
      const ziel = this.see.getRenderTarget(), b = Math.max(64, Math.round(this.bild.x * this.spiegelAnteil)), h = Math.max(64, Math.round(this.bild.y * this.spiegelAnteil));
      if (ziel.width !== b || ziel.height !== h) ziel.setSize(b, h);
      // Kleinzeug am Boden und die Zeiger fehlen im Spiegelbild, das spart Zeit
      this.ohneSpiegel.forEach((o, i) => {
        sichtbar[i] = o.visible;
        o.visible = false;
      });
      spiegeln.call(this.see, renderer, scene, kamera, geometrie, material, gruppe);
      this.ohneSpiegel.forEach((o, i) => (o.visible = sichtbar[i]));
      this.seeWerte.uEcht.value = 1;
    };
    this.scene.add(this.see);
  }

  /** Wo ein Baum oder ein grosser Stein auf der Wiese stehen darf */
  private platzFrei(x: number, z: number, rand: number): boolean {
    if (wegAbstand(x, z) < 1.6 + rand) return false;
    if (aufWegLage(FELS_WEG, x, z).d < 3.6 + rand) return false;
    for (const o of ORTE) if (Math.hypot(x - o.x, z - o.z) < 3.2 + rand) return false;
    for (const w of WECKBAR) {
      if (!w.stehen) continue;
      if (Math.hypot(x - w.stehen[0], z - w.stehen[1]) < 2.2 + rand) return false;
    }
    if (Math.hypot(x - ZAEHLER_ORT[0], z - ZAEHLER_ORT[1]) < 3.5 || Math.hypot(x - FRAU_UFER[0], z - FRAU_UFER[1]) < 3) return false;
    if (Math.hypot(x - ZAEHLER_FUSS[0], z - ZAEHLER_FUSS[1]) < 2.5) return false;
    if (Math.abs(x) < 4 && z > 24) return false;
    return true;
  }

  private bauePflanzen(): void {
    const r = this.rnd, c = this.farbe;

    // Gras: kurze, silbrig grüne Büschel in der Wiese und auf der Insel
    const grasListe = this.sammle(this.mobil ? 9000 : 20000, () => {
      const insel = r() < 0.06;
      const w = r() * Math.PI * 2, p = 20.6 + r() * 12.5;
      const [x, z] = insel ? [INSEL.x + (r() * 2 - 1) * 3.6, INSEL.z + (r() * 2 - 1) * 3.6] : ringOrt(w, p);
      if (insel && inselAbstand(x, z) > 3.4) return null;
      const h = hoehe(x, z);
      if (h < WASSER_Y + 0.3 || this.aufSteg(x, z, -0.3)) return null;
      if (wegAbstand(x, z) < 0.95 + r() * 0.4) return null;
      if (aufWegLage(FELS_WEG, x, z).d < 2.2) return null;
      if (!insel && rho(x, z) > 30 && r() < 0.6) return null;
      if (this.platte(x, z) > -Infinity) return null;
      c.copy(WIESE).lerp(WIESE_HELL, hash2(x * 0.3, z * 0.3) * 0.6).lerp(WIESE_SILBER, hash2(z * 0.2, x * 0.2) * 0.5).multiplyScalar(0.9 + r() * 0.25);
      const s = 0.65 + r() * 0.6;
      return { x, y: h - 0.02, z, s, sy: s * (0.6 + r() * 0.6), rot: r() * 6.28, farbe: c.clone() };
    });
    this.gras = this.setze(grasbueschel(), wachMaterial({ vertexColors: true, wind: 0.14, side: THREE.DoubleSide, normalOben: true }), grasListe);
    this.gras.frustumCulled = false;
    this.grasVoll = grasListe.length;
    this.ohneSpiegel.push(this.gras);

    // Kleine Bergblumen zwischen dem Gras: weiss, blassrosa, hellblau und gelb
    const farben = ['#f6f4ef', '#f3c9d2', '#bccbf0', '#f2d670'].map(F);
    const bluemchen = this.setze(bluete(0.045, 0.05), wachMaterial({ vertexColors: true, side: THREE.DoubleSide, normalOben: true }), this.sammle(this.mobil ? 350 : 700, () => {
      const [x, z] = ringOrt(r() * Math.PI * 2, 21 + r() * 10);
      const h = hoehe(x, z);
      if (wegAbstand(x, z) < 1.1 || h < WASSER_Y + 0.4 || aufWegLage(FELS_WEG, x, z).d < 2) return null;
      // in kleinen Flecken
      if (hash2(Math.round(x / 3), Math.round(z / 3)) < 0.55) return null;
      return { x, y: h, z, s: 0.8 + r() * 0.6, rot: r() * 6.28, farbe: farben[Math.floor(r() * 4)] };
    }));
    this.ohneSpiegel.push(bluemchen);

    // Nadelbäume in kleinen Gruppen auf der Wiese und auf Absätzen im Fels
    const nadel = wachMaterial({ vertexColors: true, kantig: true, zusatz: NAH_AUS });
    const formen = [nadelbaum(5, 0.85), nadelbaum(6, 0.7)];
    const baeume: Platz[] = [];
    const gruppen = this.sammle(this.mobil ? 9 : 13, () => {
      const w = r() * Math.PI * 2, p = 26 + r() * 12;
      const [x, z] = ringOrt(w, p);
      if (Math.abs(winkel(w, 0)) < 0.35 || Math.abs(winkel(w, W_FELS)) < 0.3) return null;
      return { x, y: 0, z, s: 1, rot: 0 };
    });
    for (const g of gruppen) {
      for (let k = 0; k < 4; k++) {
        const x = g.x + (r() - 0.5) * 7, z = g.z + (r() - 0.5) * 7;
        if (!this.platzFrei(x, z, 0.5) || rho(x, z) < 24.5 || imMeditationsBlick(x, z)) continue;
        if (baeume.some((b) => Math.hypot(b.x - x, b.z - z) < 2.6)) continue;
        const s = 1.2 + r() * 1.1, t = 0.85 + r() * 0.3;
        baeume.push({ x, y: hoehe(x, z) - 0.2, z, s, sy: s * (1.0 + r() * 0.35), rot: r() * 6.28, farbe: new THREE.Color(t, t, t * (0.95 + r() * 0.1)) });
      }
    }
    formen.forEach((f, k) => this.setze(f, nadel, baeume.filter((_, i) => i % 2 === k), true));
    for (const b of baeume) {
      this.hindernisse.push({ x: b.x, z: b.z, r: 0.25 * b.s, y0: b.y, y1: b.y + 1.4 * (b.sy ?? b.s) });
      this.merke(b.x, b.z, 0.32 * b.s + 0.2);
    }

    // Felsbrocken: grosse im Rand, Geröll an seinem Fuss, einzelne in der Wiese
    const stein = wachMaterial({ vertexColors: true, kantig: true });
    [felsbrocken(2), felsbrocken(7), felsbrocken(11)].forEach((geo, k) => {
      const liste = this.sammle(this.mobil ? 40 : 60, () => {
        const w = r() * Math.PI * 2, gross = r() < 0.45;
        const p = gross ? 31 + r() * 15 : 28 + r() * 6;
        const [x, z] = ringOrt(w, p);
        if (!this.platzFrei(x, z, gross ? 1.5 : 0.5) || Math.abs(winkel(w, 0)) < 0.22) return null;
        // Nicht über der Kerbe des Felspfads, sonst hinge der Brocken in der Luft
        if (aufWegLage(FELS_WEG, x, z).d < (gross ? 10 : 5) || imMeditationsBlick(x, z)) return null;
        const s = gross ? 1.8 + r() * 3.2 : 0.4 + r() * 0.9;
        return { x, y: hoehe(x, z) - (gross ? 0.38 : 0.25) * s, z, s, sy: s * (0.6 + r() * 0.5), rot: r() * 6.28, neig: (r() - 0.5) * 0.4 };
      });
      this.setze(geo, stein, liste, true);
      for (const b of liste) if (rho(b.x, b.z) < 33) this.merke(b.x, b.z, 0.6 * b.s + 0.15);
      if (k === 0) this.steinGeo = geo;
    });
    this.steinMat = stein;

    // Steine am Grund: Man sieht sie erst, wenn das Wasser klar ist
    this.setze(felsbrocken(4), wachMaterial({ vertexColors: true, kantig: true }), this.sammle(this.mobil ? 50 : 90, () => {
      const [x, z] = ringOrt(r() * Math.PI * 2, 12 + r() * 6.5);
      if (inselAbstand(x, z) < 5) return null;
      const s = 0.25 + r() * 0.5;
      return { x, y: hoehe(x, z) - 0.1 * s, z, s, sy: s * 0.6, rot: r() * 6.28 };
    }));

    this.baueAtemblumen();
  }

  private steinGeo!: THREE.BufferGeometry;
  private steinMat!: THREE.Material;

  private baueOrte(): void {
    const [o1, o2, o3] = ORTE;
    const stein = wachMaterial({ vertexColors: true, kantig: true });
    // Ort 1: ein flacher Stein am Wasser
    const platteGeo = (saat: number, farbe: string, hell: string) => {
      const g = zittere(new THREE.CylinderGeometry(1.22, 1.38, 0.5, 11, 2), 0.05, saat);
      g.translate(0, -0.25, 0);
      return verlauf(g, farbe, hell);
    };
    const p1 = new THREE.Mesh(platteGeo(3, '#5c5f66', '#93938e'), stein);
    p1.scale.set(1, 1, 0.85);
    p1.rotation.y = Math.atan2(o1.x, o1.z);
    this.stelle(p1, o1.x, o1.z, 0.16);
    // Ort 3: eine Felsbank mit einem Rücken aus Fels
    const p3 = new THREE.Mesh(platteGeo(9, '#545a64', '#8a8f97'), stein);
    p3.scale.set(1, 1, 0.8);
    this.stelle(p3, o3.x, o3.z, 0.16);
    const lehne = new THREE.Mesh(felsbrocken(13), stein);
    lehne.scale.set(1.9, 1.5, 1.2);
    // Schräg hinter der Bank, damit beim Sitzen der Blick über die Schulter frei bleibt
    const aussen = ringOrt(Math.atan2(o3.x, o3.z) + 0.085, 22.6);
    lehne.rotation.y = 0.7;
    this.stelle(lehne, aussen[0], aussen[1], 0.3);
    this.merke(aussen[0], aussen[1], 1.3);
    // Ort 2: Wurzeln der Weide und weiches Gras, nichts weiter
    void o2;
    this.baueSaeulen();
  }

  private baueWeckbares(): void {
    const r = this.rnd;

    // Das Schilf am Südwestufer: liegt flach und grau, bis es erwacht
    const schilfGeo = schilf(3);
    for (let i = 0; i < 400 && this.schilfTeile.length < (this.mobil ? 70 : 110); i++) {
      const w = -1.75 + r() * 1.2, p = 17.2 + r() * 3;
      const [x, z] = ringOrt(w, p);
      if (Math.hypot(x - ORTE[0].x, z - ORTE[0].z) < 3.4 || Math.hypot(x - TRITT_LINIE[0][0], z - TRITT_LINIE[0][1]) < 2.6) continue;
      if (wegAbstand(x, z) < 1.3) continue;
      if (this.schilfTeile.some((s) => Math.hypot(s.x - x, s.z - z) < 0.55)) continue;
      this.schilfTeile.push({ x, y: hoehe(x, z) - 0.05, z, s: 0.75 + r() * 0.5, rot: r() * 6.28, neig: 0.8 + r() * 0.5 });
    }
    this.schilfMat = wachMaterial({ vertexColors: true, wind: 0.06, side: THREE.DoubleSide, normalOben: true });
    this.schilfMesh = new THREE.InstancedMesh(schilfGeo, this.schilfMat, this.schilfTeile.length);
    this.schilfMesh.castShadow = this.schilfMesh.receiveShadow = true;
    this.scene.add(this.schilfMesh);
    this.stelleSchilf(0);

    // Seerosen im Nordosten: Blätter schwimmen immer, die Blüten öffnen sich erst
    const so = WECKBAR.find((w) => w.id === 'seerosen')!;
    const blaetter: Platz[] = [], blueten: Platz[] = [];
    for (let i = 0; i < 300 && blaetter.length < 46; i++) {
      const w = r() * Math.PI * 2, d = Math.sqrt(r()) * 7.5;
      const x = so.x + Math.cos(w) * d, z = so.z + Math.sin(w) * d;
      if (rho(x, z) > 17.6 || blaetter.some((b) => Math.hypot(b.x - x, b.z - z) < 0.75)) continue;
      const s = 0.65 + r() * 0.7, t = 0.85 + r() * 0.3;
      blaetter.push({ x, y: WASSER_Y + 0.012, z, s, rot: r() * 6.28, farbe: new THREE.Color(t, t, t) });
      if (blaetter.length % 3 === 0) blueten.push({ x: x + 0.05, y: WASSER_Y + 0.03, z: z - 0.04, s: 0.9 + r() * 0.5, rot: r() * 6.28 });
    }
    this.ohneSpiegel.push(this.setze(seerosenblatt(), wachMaterial({ vertexColors: true }), blaetter));
    this.bluetenMat = wachMaterial({ vertexColors: true, side: THREE.DoubleSide, leuchten: 0.12, normalOben: true });
    eigen(this.bluetenMat).uWachsen.value = 0.001;
    this.ohneSpiegel.push(this.setze(seerose(), this.bluetenMat, blueten));

    // Libellen über dem Schilf
    const li = WECKBAR.find((w) => w.id === 'libellen')!;
    const rumpf = verbinde([
      verlauf(new THREE.CylinderGeometry(0.012, 0.02, 0.34, 6).rotateX(Math.PI / 2).translate(0, 0, -0.1), '#1f4f9a', '#4fa3e0'),
      faerbe(new THREE.SphereGeometry(0.028, 8, 6).translate(0, 0, 0.08), '#2c6bb8'),
      faerbe(new THREE.SphereGeometry(0.03, 8, 6).scale(1.2, 0.9, 0.9).translate(0, 0.005, 0.125), '#3a86d0'),
    ]);
    const fluegel = new THREE.PlaneGeometry(0.2, 0.05).translate(0.1, 0, 0).rotateX(-Math.PI / 2);
    const rm = wachMaterial({ vertexColors: true, immer: 1, leuchten: 0.25 });
    const fm = new THREE.MeshBasicMaterial({ color: '#e8f4ff', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
    for (let i = 0; i < (this.mobil ? 5 : 8); i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(rumpf, rm));
      for (const [seite, z] of [[1, 0.06], [-1, 0.06], [1, 0.0], [-1, 0.0]]) {
        const f = new THREE.Mesh(fluegel, fm);
        f.position.set(0, 0.02, z);
        f.scale.x = seite;
        g.add(f);
      }
      g.visible = false;
      this.scene.add(g);
      const w = r() * 6.28, d = 1 + r() * 4;
      this.libellen.push({ g, x: li.x + Math.cos(w) * d, z: li.z + Math.sin(w) * d, h: 0.6 + r() * 0.8, p: r() * 100, v: 0.7 + r() * 0.6, dreh: 0 });
    }

    // Trittsteine: Sie liegen unter Wasser, bis sie erwachen, dann heben sie sich nacheinander
    const trittGeo = decke(verlauf(zittere(new THREE.CylinderGeometry(0.5, 0.58, 0.7, 10, 2).translate(0, -0.35, 0), 0.05, 5), '#6a6a66', '#b3ada0'), '#8d9a6a', 0.92, 0.35);
    this.tritte = new THREE.InstancedMesh(trittGeo, wachMaterial({ vertexColors: true, kantig: true }), TRITT_N);
    this.tritte.castShadow = this.tritte.receiveShadow = true;
    this.scene.add(this.tritte);
    this.klickbar.push(this.tritte);
    this.stelleTritte(0);

    this.baueWeide();
    this.baueFelspfad();

    // Schwebende Lichter markieren, was noch schläft
    const marke: Record<string, [number, number, number]> = {
      windstille: [3.0, 16.4, 1.9],
      wasser: [-8.6, 15.9, 1.8],
      schilf: [-18.6, 8.4, 2.3],
      seerosen: [12.6, -12.6, 1.6],
      libellen: [-19.2, 3.4, 2.5],
      trittsteine: [-18.2, -4.5, 1.5],
      weide: [-6.8, -2.0, 2.6],
      spiegel: [2.2, -17.8, 2.1],
      felspfad: [-15.6, -21.8, 2.0],
    };
    for (const w of WECKBAR) {
      const s = this.glanz('#fff0cc', 1.6, 1.5);
      s.material.opacity = 0.8;
      const [x, z, dy] = marke[w.id] ?? [w.x, w.z, 1.7];
      s.position.set(x, Math.max(hoehe(x, z), WASSER_Y) + dy, z);
      this.scene.add(s);
      this.marken.push({ id: w.id, sprite: s });
    }
  }

  /** Das Schilf richtet sich auf: offen = 0 liegt es flach, 1 steht es */
  private stelleSchilf(auf: number): void {
    if (Math.abs(auf - this.schilfStand) < 0.003) return;
    this.schilfStand = auf;
    const e = glatt(0, 1, auf);
    this.schilfTeile.forEach((s, i) => {
      this.hilfE.set(misch(s.neig, 0.06 + 0.06 * Math.sin(i), e), s.rot, 0, 'YXZ');
      this.hilfQ.setFromEuler(this.hilfE);
      const h = s.s * misch(0.7, 1, e);
      this.hilfM.compose(this.hilfV.set(s.x, s.y, s.z), this.hilfQ, this.hilfS.set(s.s, h, s.s));
      this.schilfMesh.setMatrixAt(i, this.hilfM);
    });
    this.schilfMesh.instanceMatrix.needsUpdate = true;
  }

  /** Die Trittsteine heben sich nacheinander aus dem Wasser */
  private stelleTritte(auf: number): void {
    if (Math.abs(auf - this.trittStand) < 0.002) return;
    this.trittStand = auf;
    for (let i = 0; i < TRITT_N; i++) {
      const [x, z] = trittOrt(i), e = glatt(i * 0.08, i * 0.08 + 0.36, auf);
      const y = misch(TRITT_Y - 1.3, TRITT_Y, e);
      this.hilfQ.setFromEuler(this.hilfE.set((hash2(i, 1) - 0.5) * 0.06, hash2(i, 2) * 6.28, (hash2(i, 3) - 0.5) * 0.06));
      const s = 0.85 + hash2(i, 4) * 0.3;
      this.hilfM.compose(this.hilfV.set(x, y, z), this.hilfQ, this.hilfS.set(s, 1, s * (0.85 + hash2(i, 5) * 0.2)));
      this.tritte.setMatrixAt(i, this.hilfM);
    }
    this.tritte.instanceMatrix.needsUpdate = true;
    this.tritte.visible = auf > 0.001;
  }

  private baueWeide(): void {
    const { x: wx, z: wz } = WEIDE, y0 = hoehe(wx, wz);
    const teile: THREE.BufferGeometry[] = [];
    // Stamm: kurz und knorrig, neigt sich zur Krone hin nach Westen
    const H = 2.6;
    const stamm = new THREE.CylinderGeometry(0.3, 0.55, H, 12, 8).translate(0, H / 2, 0);
    const sp = stamm.attributes.position;
    const kx = KRONE.x - wx, kz = KRONE.z - wz;
    for (let i = 0; i < sp.count; i++) {
      const t = sp.getY(i) / H, w = Math.atan2(sp.getX(i), sp.getZ(i));
      const f = 1 + 0.5 * Math.pow(1 - t, 6) * (0.6 + 0.4 * Math.sin(w * 5 + 1)) + 0.06 * Math.sin(w * 3 + t * 8);
      sp.setXYZ(i, sp.getX(i) * f + kx * 0.35 * t * t, sp.getY(i), sp.getZ(i) * f + kz * 0.35 * t * t);
    }
    stamm.computeVertexNormals();
    teile.push(decke(verlauf(zittere(stamm, 0.02, 9), '#4b443c', '#7e766a'), '#7b8d5d', 0.02, 0.0));
    // Drei Äste hinauf in die Krone
    const hoch = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
    for (let k = 0; k < 4; k++) {
      const w = (k / 4) * Math.PI * 2 + 0.6, richtung = new THREE.Vector3(Math.cos(w) * 0.8 + kx * 0.25, 0.85, Math.sin(w) * 0.8 + kz * 0.25).normalize();
      const lang = 2.0 + hash2(k, 3) * 0.6;
      const ast = new THREE.CylinderGeometry(0.07, 0.17, lang, 7, 2).translate(0, lang / 2, 0);
      ast.applyQuaternion(q.setFromUnitVectors(hoch, richtung)).translate(kx * 0.35, H - 0.2, kz * 0.35);
      teile.push(verlauf(ast, '#564e45', '#7a7266'));
    }
    // Ein paar Laubpolster oben, aus denen die Zweige wachsen
    for (let k = 0; k < 7; k++) {
      const w = (k / 7) * Math.PI * 2, d = k === 6 ? 0 : 1.2 + hash2(k, 7) * 0.6, rad = 0.9 + hash2(k, 8) * 0.5;
      const g = zittere(new THREE.IcosahedronGeometry(rad, 1), rad * 0.12, k + 20);
      g.scale(1, 0.6, 1).translate(kx + Math.cos(w) * d, KRONE.hoch - 0.6 - (k === 6 ? -0.3 : 0.2), kz + Math.sin(w) * d);
      teile.push(verlauf(g, '#58744a', '#9fb983'));
    }
    const baum = new THREE.Mesh(verbinde(teile), wachMaterial({ vertexColors: true }));
    baum.position.set(wx, y0 - 0.15, wz);
    baum.castShadow = baum.receiveShadow = true;
    this.scene.add(baum);
    this.hindernisse.push({ x: wx, z: wz, r: 0.55, y0, y1: y0 + H });

    // Die hängenden Zweige: Ketten aus schmalen Blättern, die von der Krone bogenförmig nach aussen und dann gerade herabfallen.
    // Ihr Ursprung liegt oben in der Krone, damit sie beim Erwachen nach unten wachsen.
    const pos: number[] = [], col: number[] = [], nor: number[] = [];
    const rz = zufall(77), dunkel = F('#56743f'), licht = F('#b9cf92'), c = new THREE.Color();
    const kroneY = hoehe(KRONE.x, KRONE.z) + KRONE.hoch;
    const mitte = new THREE.Vector3(), tang = new THREE.Vector3(), quer = new THREE.Vector3(), dir = new THREE.Vector3(), breit = new THREE.Vector3();
    const BLAETTER = this.mobil ? 26 : 36;
    for (let k = 0; k < (this.mobil ? 110 : 170); k++) {
      const w = rz() * Math.PI * 2, a = Math.sqrt(rz());
      const ax = Math.cos(w) * (0.3 + a * (KRONE.r - 0.5)), az = Math.sin(w) * (0.3 + a * (KRONE.r - 0.5));
      const ay = -0.15 - a * a * 1.3 + (rz() - 0.5) * 0.3;
      const aus = 0.3 + rz() * 0.5;
      // Unten: am Rand bis ins Wasser, sonst über dem Boden
      const gx = KRONE.x + ax + Math.cos(w) * aus, gz = KRONE.z + az + Math.sin(w) * aus;
      const boden = Math.max(hoehe(gx, gz), WASSER_Y - 0.05) + (inselAbstand(gx, gz) < 3.2 ? 0.5 + rz() * 0.4 : 0) - kroneY;
      const punkt = (t: number, v: THREE.Vector3): THREE.Vector3 => {
        const off = aus * (1 - Math.pow(1 - Math.min(1, t * 2.2), 3));
        return v.set(ax + Math.cos(w) * off, misch(ay, boden, Math.pow(t, 1.1)), az + Math.sin(w) * off);
      };
      const ton = rz();
      for (let j = 0; j < BLAETTER; j++) {
        const t = (j + 0.3 + rz() * 0.4) / BLAETTER, seite = j % 2 ? 1 : -1;
        punkt(t, mitte);
        punkt(Math.min(1, t + 0.02), tang).sub(mitte).normalize();
        // Die Blätter stehen abwechselnd zu beiden Seiten und zeigen schräg nach unten
        const qw = w + (j % 4 < 2 ? Math.PI / 2 : 0);
        quer.set(Math.cos(qw), 0, Math.sin(qw));
        dir.copy(tang).addScaledVector(quer, seite * 0.42).normalize();
        breit.crossVectors(dir, tang).normalize();
        if (breit.lengthSq() < 0.5) breit.copy(quer);
        const L = misch(0.1, 0.16, t) * (0.85 + rz() * 0.3), B = L * 0.3;
        mitte.addScaledVector(quer, seite * 0.018);
        const e = [
          [mitte.x - dir.x * L * 0.15, mitte.y - dir.y * L * 0.15, mitte.z - dir.z * L * 0.15],
          [mitte.x + dir.x * L * 0.4 + breit.x * B, mitte.y + dir.y * L * 0.4 + breit.y * B, mitte.z + dir.z * L * 0.4 + breit.z * B],
          [mitte.x + dir.x * L, mitte.y + dir.y * L, mitte.z + dir.z * L],
          [mitte.x + dir.x * L * 0.4 - breit.x * B, mitte.y + dir.y * L * 0.4 - breit.y * B, mitte.z + dir.z * L * 0.4 - breit.z * B],
        ];
        c.copy(dunkel).lerp(licht, 0.2 + 0.55 * t + 0.25 * ton).multiplyScalar(0.82 + 0.3 * rz());
        for (const i of [0, 1, 2, 0, 2, 3]) {
          pos.push(...e[i]);
          col.push(c.r, c.g, c.b);
          nor.push(0, 1, 0);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    this.weideMat = wachMaterial({ vertexColors: true, wind: 0.025, side: THREE.DoubleSide, normalOben: true, zusatz: NAH_AUS });
    eigen(this.weideMat).uWachsen.value = 0.35;
    const zweige = new THREE.Mesh(g, this.weideMat);
    zweige.position.set(KRONE.x, kroneY, KRONE.z);
    zweige.castShadow = true;
    zweige.frustumCulled = false;
    this.scene.add(zweige);
  }

  private baueFelspfad(): void {
    // Flache Steine liegen verstreut im Geröll am Fuss der Kerbe. Beim Aufstieg rücken sie zu Stufen zusammen.
    const r = zufall(23);
    const geo = decke(verlauf(zittere(new THREE.BoxGeometry(1.5, 0.34, 0.95, 2, 1, 2), 0.06, 3), '#5d636d', '#a3a8b0'), '#b4ae8b', 0.85, 0.4);
    for (let i = 0; i < FELS_N; i++) {
      const p = aufStrecke(FELS, (i + 0.5) / FELS_N), y = rampe(((i + 0.5) / FELS_N) * FELS_L);
      const fest = new THREE.Matrix4().compose(
        new THREE.Vector3(p.x, y, p.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.dreh + Math.PI / 2 + (hash2(i, 5) - 0.5) * 0.12, 0)),
        new THREE.Vector3(1, 1, 1),
      );
      // Lose liegen sie links und rechts des unteren Wegs
      const q = aufStrecke(FELS, r() * 0.35), seite = (r() < 0.5 ? -1 : 1) * (1.4 + r() * 1.8);
      const lx = q.x + Math.cos(q.dreh) * seite, lz = q.z - Math.sin(q.dreh) * seite;
      this.felsTritte.push({ fest, lose: { x: lx, y: hoehe(lx, lz) + 0.05, z: lz, e: new THREE.Euler((r() - 0.5) * 0.7, r() * 6.28, (r() - 0.5) * 0.7) }, y });
    }
    this.felsMesh = new THREE.InstancedMesh(geo, this.steinMat, FELS_N);
    this.felsMesh.castShadow = this.felsMesh.receiveShadow = true;
    this.scene.add(this.felsMesh);
    this.klickbar.push(this.felsMesh);
    this.legeFelsstufen(0);
  }

  /** Stellt die Felsstufen: e(i) = 0 liegt Stein i lose im Geröll, 1 an seinem Platz als Stufe */
  private stelleFelsstufen(e: (i: number) => number): void {
    const a = new THREE.Vector3(), b = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), s = new THREE.Vector3();
    this.felsTritte.forEach((t, i) => {
      const k = glatt(0, 1, e(i));
      t.fest.decompose(b, qb, s);
      a.set(t.lose.x, t.lose.y, t.lose.z);
      qa.setFromEuler(t.lose.e);
      a.lerp(b, k).y += Math.sin(k * Math.PI) * 0.8;
      qa.slerp(qb, k);
      this.hilfM.compose(a, qa, s.set(1, 1, 1));
      this.felsMesh.setMatrixAt(i, this.hilfM);
    });
    this.felsMesh.instanceMatrix.needsUpdate = true;
  }

  private legeFelsstufen(n: number): void {
    this.gelegt = n;
    this.stelleFelsstufen((i) => (i < n ? 1 : 0));
  }

  private baueFiguren(): void {
    // Der Steg der Fährfrau, aus denselben Brettern wie im Flüsterwald, quer zum Ufer
    const teile: THREE.BufferGeometry[] = [];
    let i = 0;
    for (let s = 0.15; s < STEG.lang - 0.1; s += 0.375, i++) {
      const g = new THREE.BoxGeometry(STEG.breit * 2 + (hash2(i, 1) - 0.5) * 0.14, 0.07, 0.335);
      g.rotateY((hash2(i, 2) - 0.5) * 0.05).translate((hash2(i, 4) - 0.5) * 0.06, STEG.y - 0.035, -s);
      teile.push(faerbe(g, F('#9a7b5a').multiplyScalar(0.8 + hash2(i, 3) * 0.36)));
    }
    for (const x of [-STEG.breit + 0.22, STEG.breit - 0.22]) teile.push(faerbe(new THREE.BoxGeometry(0.12, 0.14, STEG.lang).translate(x, STEG.y - 0.14, -STEG.lang / 2), '#5f4a37'));
    [1.2, 2.6, 4.2].forEach((s, k) => {
      for (const x of [-STEG.breit + 0.02, STEG.breit - 0.02]) {
        const oben = STEG.y + (k === 2 ? 0.5 : 0.04);
        teile.push(verlauf(new THREE.CylinderGeometry(0.085, 0.1, oben + 3.2, 7).translate(x, (oben - 3.2) / 2, -s), '#3d3128', '#7d654c'));
      }
    });
    const steg = new THREE.Mesh(verbinde(teile), wachMaterial({ vertexColors: true }));
    steg.position.set(STEG.wurzel[0], 0, STEG.wurzel[1]);
    steg.rotation.y = W_STEG;
    steg.castShadow = steg.receiveShadow = true;
    this.scene.add(steg);
    this.klickbar.push(steg);

    this.boot = baueBoot(this.schein);
    this.scene.add(this.boot.gruppe);
    const be = eigen(this.boot.lampe);
    be.uImmer.value = 1;
    be.uLeuchten.value = 4.5;
    this.boot.schein.material.opacity = 0.5;
    this.faehrfrau = baueFaehrfrau();
    this.scene.add(this.faehrfrau.gruppe);
    this.setzeFaehre(false);

    // Der Wolkenzähler, sein Stein mit dem Buch und das Papierschiffchen
    this.zaehler = baueWolkenzaehler();
    this.scene.add(this.zaehler.gruppe);
    this.stelleZaehler(ZAEHLER_ORT, this.blickZumSee(ZAEHLER_ORT));
    const sitz = new THREE.Mesh(this.steinGeo, this.steinMat);
    sitz.scale.set(0.9, 0.55, 0.8);
    this.stelle(sitz, BUCH_STEIN[0], BUCH_STEIN[1], 0.05);
    this.merke(BUCH_STEIN[0], BUCH_STEIN[1], 0.6);
    this.buch = new THREE.Mesh(buchZu(), wachMaterial({ vertexColors: true, immer: 1 }));
    this.buch.position.set(BUCH_STEIN[0], hoehe(BUCH_STEIN[0], BUCH_STEIN[1]) + 0.42, BUCH_STEIN[1]);
    this.buch.rotation.set(0, 0.5, 0.06);
    this.buch.visible = false;
    this.buch.castShadow = true;
    this.scene.add(this.buch);
    this.papier = new THREE.Mesh(papierschiff(), wachMaterial({ vertexColors: true, immer: 1, side: THREE.DoubleSide }));
    this.papier.scale.setScalar(1.6);
    this.papier.visible = false;
    this.scene.add(this.papier);
  }

  private blickZumSee(p: number[]): number {
    return Math.atan2(-p[0], -p[1]);
  }

  private stelleZaehler(p: number[], dreh: number): void {
    this.zaehler.gruppe.position.set(p[0], this.bodenHoehe(p[0], p[1]), p[1]);
    this.zaehler.gruppe.rotation.y = dreh;
    this.zaehlerBlick = dreh;
  }

  /** Setzt die Fährfrau und ihr Boot an den Steg oder an die Insel. Gibt zurück, wo die Wanderfigur dann steht. */
  setzeFaehre(insel: boolean): { x: number; z: number; dreh: number; blick: number } {
    this.faehreAufInsel = insel;
    const b = this.boot.gruppe, f = this.faehrfrau.gruppe;
    if (insel) {
      b.position.set(BOOT_INSEL[0], WASSER_Y, BOOT_INSEL[1]);
      b.rotation.set(0, 0.15, 0);
      f.position.set(FRAU_INSEL[0], hoehe(FRAU_INSEL[0], FRAU_INSEL[1]), FRAU_INSEL[1]);
      f.rotation.y = Math.PI / 2;
      return { x: -2.45, z: -2.35, dreh: -Math.PI / 2 - 0.2, blick: Math.PI / 2 - 0.3 };
    }
    b.position.set(BOOT_UFER[0], WASSER_Y, BOOT_UFER[1]);
    b.rotation.set(0, W_STEG, 0);
    f.position.set(FRAU_UFER[0], hoehe(FRAU_UFER[0], FRAU_UFER[1]), FRAU_UFER[1]);
    f.rotation.y = W_STEG + Math.PI;
    const [x, z] = stegPunkt(-0.6, 0.4);
    return { x, z, dreh: W_STEG + Math.PI, blick: W_STEG };
  }

  private baueFerne(): void {
    this.baueBerge(-22, 261, BERGE, -45);
  }

  private baueWolken(): void {
    const bilder = [wolkenBild(3), wolkenBild(8), wolkenBild(13)];
    this.texturen.push(...bilder);
    const r = zufall(41);
    for (let i = 0; i < (this.mobil ? 7 : 9); i++) {
      const map = bilder[i % 3];
      const koerper = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 }));
      const rand = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending, color: new THREE.Color(1.4, 1.2, 0.95) }));
      koerper.renderOrder = -8;
      rand.renderOrder = -7;
      this.scene.add(koerper, rand);
      const w: Wolke = { koerper, rand, x: 0, y: 0, z: 0, v: 0, breit: 0, sicht: 0, loesen: -1, pause: 0 };
      this.setzeWolke(w, r, -230 + (i / 9) * 460 + (r() - 0.5) * 40);
      w.sicht = 1;
      this.wolken.push(w);
    }
  }

  private setzeWolke(w: Wolke, r: () => number, x: number): void {
    w.x = x;
    w.z = r() < 0.72 ? -60 - r() * 170 : 60 + r() * 140;
    w.y = 36 + r() * 26;
    w.v = 1.3 + r() * 1.3;
    w.breit = 55 + r() * 40;
    w.loesen = -1;
    w.sicht = 0;
  }

  /** Tippt man beim Meditieren auf eine Wolke oder ihr Spiegelbild, löst sie sich auf. */
  tippeWolke(strahl: THREE.Raycaster): boolean {
    const ziele = this.wolken.filter((w) => w.loesen < 0 && w.sicht > 0.5).map((w) => w.koerper);
    let treffer = strahl.intersectObjects(ziele, false)[0];
    const o = strahl.ray.origin, d = strahl.ray.direction;
    if (!treffer && d.y < -0.01) {
      // Das Spiegelbild: den Strahl an der Wasserfläche spiegeln
      const t = (WASSER_Y - o.y) / d.y, px = o.x + d.x * t, pz = o.z + d.z * t;
      if (rho(px, pz) < SEE_R - 0.3) {
        const r2 = new THREE.Raycaster(new THREE.Vector3(px, WASSER_Y, pz), new THREE.Vector3(d.x, -d.y, d.z));
        r2.camera = strahl.camera;
        treffer = r2.intersectObjects(ziele, false)[0];
      }
    }
    if (!treffer) return false;
    const w = this.wolken.find((x) => x.koerper === treffer!.object);
    if (!w) return false;
    w.loesen = 0;
    return true;
  }

  private baueLuft(): void {
    const r = this.rnd;
    // Glitzern über dem erwachten See
    this.glitzer = this.punkte(this.mobil ? 70 : 140, () => {
      const [x, z] = ringOrt(r() * Math.PI * 2, Math.sqrt(r()) * 17);
      return [x, WASSER_Y + 0.2 + r() * 1.6, z];
    }, new THREE.Color(1.3, 1.25, 1.15), 0.06, 1.2);
    // Nebelschwaden: über der Wiese und tief über dem Wasser
    this.baueSchwaden(this.mobil ? 8 : 12, () => ringOrt(r() * Math.PI * 2, 22 + r() * 8) as [number, number]);
    for (let i = 0; i < (this.mobil ? 10 : 16); i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.schein, transparent: true, opacity: 0.3, depthWrite: false }));
      const [x, z] = ringOrt(r() * Math.PI * 2, Math.sqrt(r()) * 16);
      const g = 12 + r() * 14;
      s.scale.set(g, g * 0.3, 1);
      s.position.set(x, WASSER_Y + 0.7 + r() * 1.1, z);
      this.scene.add(s);
      this.schwaden.push({ s, x, z, v: 0.15 + r() * 0.3, g: 0.12 + r() * 0.14 });
    }
  }

  // ---------- Zustand ----------

  /**
   * Der Wolkenzähler nach n Gesprächen: Er wird ruhiger. Nach dem dritten treibt sein Papierschiffchen auf dem See,
   * nach dem vierten liegt sein Buch auf dem Stein, und er geht zum Fuss des Felspfads (weich = er geht hin).
   * Nach dem Abschluss steht er wieder an seinem Platz am Ufer und schaut nur noch hinauf.
   */
  setzeBegegnung(n: number, fertig: boolean, weich = false): void {
    const z = this.zaehler;
    z.ruhe = fertig || n >= 4 ? 1 : [0, 0, 0.35, 0.6][n];
    this.papier.visible = n >= 3 || fertig;
    this.buch.visible = n >= 4 || fertig;
    this.zaehlerWeg = null;
    this.zaehlerGeht = false;
    if (fertig) {
      this.stelleZaehler(ZAEHLER_ORT, this.blickZumSee(ZAEHLER_ORT));
      this.legeFelsstufen(FELS_N);
    } else if (n >= 4 && weich) {
      // Am Ufer entlang über den Norden zum Fuss des Felspfads
      const p = z.gruppe.position, weg: number[][] = [[p.x, p.z]];
      const w0 = Math.atan2(p.x, p.z);
      for (let w = w0 + 0.12; w < W_FELS + Math.PI * 2 - 0.12; w += 0.14) weg.push(ringOrt(w, WEG_R));
      weg.push(WEG_FELS[0], ZAEHLER_FUSS);
      this.zaehlerWeg = weg;
      this.zaehlerS = 0;
    } else if (n >= 4) this.stelleZaehler(ZAEHLER_FUSS, W_FELS + Math.PI + 0.4);
    else this.stelleZaehler(ZAEHLER_ORT, this.blickZumSee(ZAEHLER_ORT));
    if (!weich) z.springe();
  }

  /** Beginn des Abschlusses: Der Wolkenzähler steht am Fuss des Felspfads, die Steine liegen noch lose. */
  starteAufstieg(): void {
    this.zaehlerWeg = null;
    this.zaehlerGeht = false;
    this.stelleZaehler(ZAEHLER_FUSS, W_FELS + Math.PI);
    this.zaehler.ruhe = 1;
    this.legeFelsstufen(0);
  }

  /** Ablauf des Aufstiegs: Die Steine rücken zu Stufen zusammen, dann steigen beide hinauf. */
  taktAufstieg(t: number, klang: Klang): void {
    const z = this.zaehler, g = z.gruppe;
    this.stelleFelsstufen((i) => glatt(1.6 + i * 0.36, 2.4 + i * 0.36, t));
    for (let i = this.gelegt; i < FELS_N; i++) {
      if (t < 2.3 + i * 0.36) break;
      this.gelegt = i + 1;
      klang.stein(0.6 + (i % 3) * 0.15, i);
    }
    // Er geht etwas vor der Wanderfigur los und bleibt oben neben ihr stehen
    const los = 8.8, oben = 21.8;
    if (t < los) {
      this.zaehlerGeht = false;
      g.rotation.y = dreheZu(g.rotation.y, t < 3 ? this.aufstiegDreh + Math.PI + 0.5 : this.aufstiegDreh + Math.PI, 0.05);
      return;
    }
    const k = klemme((t - los) / (oben - los), 0, 1);
    const seite = [Math.cos(this.aufstiegDreh) * 1.2, -Math.sin(this.aufstiegDreh) * 1.2];
    const weg = [ZAEHLER_FUSS, ...FELS.slice(3), [FELS_OBEN[0] + seite[0], FELS_OBEN[1] + seite[1]]];
    const p = aufStrecke(weg, k * (2 - k) * 0.5 + k * 0.5);
    g.position.set(p.x, this.bodenHoehe(p.x, p.z), p.z);
    this.zaehlerGeht = k < 1;
    if (this.zaehlerGeht) {
      g.rotation.y = dreheZu(g.rotation.y, p.dreh, 0.15);
      this.zaehlerSchritt += 0.11;
    } else g.rotation.y = dreheZu(g.rotation.y, this.aufstiegDreh, 0.03);
  }

  // ---------- In jedem Bild ----------

  taktFiguren(dt: number, zeit: number, px: number, pz: number, frei: boolean, _geht: boolean, _stakt: boolean): void {
    const b = this.boot.gruppe, f = this.faehrfrau.gruppe, g = this.zaehler.gruppe;
    b.position.y = WASSER_Y + Math.sin(zeit * 0.9) * 0.02;
    b.rotation.z = Math.sin(zeit * 0.7) * 0.012;
    if (frei) {
      const dx = px - f.position.x, dz = pz - f.position.z;
      if (Math.hypot(dx, dz) < 9) f.rotation.y = dreheZu(f.rotation.y, Math.atan2(dx, dz), dt * 2.5);
    }
    // Der Wolkenzähler geht seinen Weg, sonst schaut er hinauf. Nur wer nah kommt, bekommt einen Blick.
    if (this.zaehlerWeg) {
      const weg = this.zaehlerWeg, ganz = laenge(weg);
      this.zaehlerS += dt * 1.3;
      const p = aufStrecke(weg, this.zaehlerS / ganz);
      g.position.set(p.x, this.bodenHoehe(p.x, p.z), p.z);
      g.rotation.y = dreheZu(g.rotation.y, p.dreh, dt * 5);
      this.zaehlerGeht = true;
      this.zaehlerSchritt += dt * 7;
      if (this.zaehlerS >= ganz) {
        this.zaehlerWeg = null;
        this.zaehlerGeht = false;
        this.zaehlerBlick = W_FELS + Math.PI + 0.4;
      }
    } else if (frei) {
      const dx = px - g.position.x, dz = pz - g.position.z;
      const ziel = Math.hypot(dx, dz) < 5 ? Math.atan2(dx, dz) : this.zaehlerBlick;
      g.rotation.y = dreheZu(g.rotation.y, ziel, dt * 1.5);
    }
    if (this.zaehlerGeht && !this.zaehlerWeg) this.zaehlerSchritt += dt * 7;
    this.faehrfrau.takt(dt, zeit, false, false);
    this.zaehler.takt(dt, zeit, this.zaehlerGeht, this.zaehlerSchritt);
  }

  protected taktEigen(dt: number, zeit: number, g: number): void {
    this.zeit = zeit;
    const w = this.wach;
    const weich = (x: number) => x * x * (3 - 2 * x);

    // Das Wasser: Wind, Klarheit, Spiegel
    const sw = this.seeWerte;
    sw.uWind.value = 1 - 0.92 * weich(w.windstille);
    sw.uKlar.value = weich(w.wasser);
    sw.uSpiegel.value = weich(w.spiegel);
    this.windKraft = misch(1.8, 0.45, w.windstille);

    // Schilf richtet sich auf und wiegt sich im Wind, der übrig ist
    this.stelleSchilf(w.schilf);
    eigen(this.schilfMat).uWind.value = 0.02 + 0.07 * w.schilf + 0.06 * (1 - w.windstille);
    // Seerosen öffnen sich
    eigen(this.bluetenMat).uWachsen.value = Math.max(0.001, weich(w.seerosen));
    // Trittsteine heben sich
    this.stelleTritte(w.trittsteine);
    // Die Weide lässt ihre Zweige herab
    eigen(this.weideMat).uWachsen.value = misch(0.35, 1, weich(w.weide));
    eigen(this.weideMat).uWind.value = 0.012 + 0.02 * w.weide + 0.03 * (1 - w.windstille);
    // Der Himmel bekommt seinen rosa Saum, wenn der See erwacht
    this.himmelRosa.uRosaKraft.value = 0.55;
    (this.glitzer.material as THREE.ShaderMaterial).uniforms.uAlpha.value = 0.55 * w.spiegel;

    // Libellen: schwirren über dem Schilf, stehen kurz in der Luft und schiessen weiter
    this.libellen.forEach((l, i) => {
      l.g.visible = w.libellen > 0.5;
      if (!l.g.visible) return;
      const a = zeit * 0.35 * l.v + l.p;
      const ruck = Math.floor(a), f = a - ruck, e = f < 0.3 ? glatt(0, 0.3, f) : 1;
      const ziel = (k: number) => [l.x + Math.sin(k * 2.7 + i) * 2.4, l.z + Math.cos(k * 1.9 + i * 3) * 2.4];
      const [ax, az] = ziel(ruck), [bx, bz] = ziel(ruck + 1);
      const x = misch(ax, bx, e), z = misch(az, bz, e);
      const y = Math.max(hoehe(x, z), WASSER_Y) + l.h + Math.sin(zeit * 2.3 + i) * 0.12;
      l.g.position.set(x, y, z);
      if (f < 0.3) l.dreh = Math.atan2(bx - ax, bz - az);
      l.g.rotation.y = dreheZu(l.g.rotation.y, l.dreh, dt * 8);
      const schlag = Math.sin(zeit * 48 + i) * 0.45;
      l.g.children.forEach((c, k) => {
        if (k > 0) c.rotation.z = (k % 2 ? 1 : -1) * schlag + (k > 2 ? 0.15 : -0.1);
      });
    });

    // Das Papierschiffchen treibt langsam im Kreis
    if (this.papier.visible) {
      const a = zeit * 0.06;
      const x = PAPIER.x + Math.cos(a) * 1.4, z = PAPIER.z + Math.sin(a * 1.3) * 1.1;
      this.papier.position.set(x, WASSER_Y + 0.01 + Math.sin(zeit * 1.4) * 0.01, z);
      this.papier.rotation.set(Math.sin(zeit * 1.1) * 0.05, -a + 1.2, Math.sin(zeit * 0.9) * 0.06);
    }

    // Wolken ziehen von West nach Ost. Angetippt bekommen sie einen hellen Rand und lösen sich im Weiterziehen auf.
    const r = this.rnd;
    const grau = this.farbe.set('#8e96a2'), weiss = new THREE.Color(1, 1, 1), rosa = F('#ffd8da');
    for (const wo of this.wolken) {
      if (wo.pause > 0) {
        wo.pause -= dt;
        wo.koerper.visible = wo.rand.visible = false;
        if (wo.pause <= 0) this.setzeWolke(wo, r, -235);
        continue;
      }
      wo.koerper.visible = true;
      wo.x += wo.v * dt;
      let alpha: number;
      if (wo.loesen >= 0) {
        wo.loesen += dt;
        const t = wo.loesen;
        alpha = wo.sicht * (1 - glatt(0.8, 5.5, t));
        wo.rand.material.opacity = Math.sin(Math.PI * Math.min(1, t / 3.2)) * 0.75 * wo.sicht;
        wo.rand.visible = true;
        wo.y += dt * 1.1;
        if (t > 6) wo.pause = 8 + r() * 14;
      } else {
        wo.sicht = Math.min(1, wo.sicht + dt / 10) * (1 - glatt(205, 240, wo.x));
        if (wo.x > 240) wo.pause = 2 + r() * 8;
        alpha = wo.sicht;
        wo.rand.visible = false;
      }
      const auf = 1 + (wo.loesen >= 0 ? glatt(0, 6, wo.loesen) * 0.28 : 0);
      wo.koerper.position.set(wo.x, wo.y, wo.z);
      wo.koerper.scale.set(wo.breit * auf, wo.breit * 0.5 * auf, 1);
      wo.rand.position.copy(wo.koerper.position);
      wo.rand.scale.set(wo.breit * auf * 1.12, wo.breit * 0.56 * auf, 1);
      const tief = 1 - glatt(0.15, 0.4, wo.y / Math.hypot(wo.x, wo.z));
      wo.koerper.material.color.copy(grau).lerp(weiss, 0.25 + 0.75 * g).lerp(rosa, tief * 0.35 * g);
      wo.koerper.material.opacity = alpha * (0.75 + 0.2 * g);
    }

    // Die Laterne der Fähre
    const bl = this.boot.gruppe.position, lo = this.boot.lampenOrt;
    this.hilfV.copy(lo).applyAxisAngle(this.hilfS.set(0, 1, 0), this.boot.gruppe.rotation.y);
    u.uLichter.value[7].set(bl.x + this.hilfV.x, bl.y + this.hilfV.y, bl.z + this.hilfV.z, 8);
    u.uLichtFarben.value[7].setRGB(1.2, 0.7, 0.3);
  }

  entsorge(): void {
    this.see.getRenderTarget().dispose();
    super.entsorge();
  }
}
