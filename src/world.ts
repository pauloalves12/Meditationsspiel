// Das Nebeltal: Gelände, Himmel, Licht, Pflanzen, Wasser und alles, was erwachen kann.
// Die ganze Landschaft entsteht im Code. Jede Farbe hat einen schlafenden und einen
// erwachten Zustand, zwischen denen die Schattierung stufenlos blendet.

import * as THREE from 'three';
import { WECKBAR, ORTE } from './content';
import { u, wachMaterial, eigenMaterial, eigen, KOPF, AUSGABE, ANZAHL_FLECKEN, type Zusatz } from './material';
import { zufall, glatt, misch, klemme, hash2, rausch, fbm, faerbe, verlauf, decke, zittere, verbinde, scheinTextur } from './geo';
import { baueFaehrfrau, baueBoot, type Boot, type Figur } from './figuren';

export const WASSER_Y = -0.5;

// ---------- Lage der Dinge ----------

/** Weiche Kurve durch die Punkte, als dichte Folge kurzer Strecken. */
function kurve(p: number[][], teile: number): number[][] {
  const aus: number[][] = [];
  const n = p.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(n - 1, i + 2)];
    for (let k = 0; k < teile; k++) {
      const t = k / teile, t2 = t * t, t3 = t2 * t;
      aus.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  aus.push(p[n - 1].slice());
  return aus;
}

function abstandLinie(x: number, z: number, p: number[][]): number {
  let best = Infinity;
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i][0], az = p[i][1], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) best = d;
  }
  return best;
}

const BACH_PUNKTE = [[-22, -4], [-13, -12], [-5, -21], [-1, -30], [1, -39]];
const BACH = kurve(BACH_PUNKTE, 6);
const bachAbstand = (x: number, z: number): number => (x < -27 || x > 6 || z > 1 || z < -44 ? 99 : abstandLinie(x, z, BACH));

/** Die Brücke liegt quer über dem Bach, dort wo der Weg ihn kreuzt. */
const BR = (() => {
  let bx = 0, bz = 0, dx = 1, dz = 0, best = Infinity;
  for (let i = 0; i < BACH.length - 1; i++) {
    const ax = BACH[i][0], az = BACH[i][1], ex = BACH[i + 1][0] - ax, ez = BACH[i + 1][1] - az;
    const t = Math.min(1, Math.max(0, ((-9 - ax) * ex + (-16.5 - az) * ez) / (ex * ex + ez * ez)));
    const px = ax + ex * t, pz = az + ez * t, d = Math.hypot(px + 9, pz + 16.5);
    if (d < best) {
      best = d;
      bx = px;
      bz = pz;
      const l = Math.hypot(ex, ez);
      dx = ex / l;
      dz = ez / l;
    }
  }
  return { x: bx, z: bz, qx: -dz, qz: dx, L: 3.3, breit: 0.93, yA: 0, yB: 0 };
})();

const WEGE = [
  kurve([[0, 34], [-3, 22], [-6.2, 14.5], [-2, 2], [3, -10], [6.5, -23], [7.9, -32.6]], 5),
  kurve([[-2, 2], [-5.5, -8], [BR.x + BR.qx * 3.7, BR.z + BR.qz * 3.7], [BR.x - BR.qx * 3.7, BR.z - BR.qz * 3.7], [-14, -21.5]], 5),
];
const wegAbstand = (x: number, z: number): number =>
  Math.abs(x) > 24 || z > 40 || z < -38 ? 99 : Math.min(abstandLinie(x, z, WEGE[0]), abstandLinie(x, z, WEGE[1]));

export const LATERNEN_ORTE = [[-1.6, 27], [-3.4, 7.5], [1.8, -5], [5.6, -17], [8.6, -28.5], [-6.9, -10.5]];

/** Der Steg am See. */
export const STEG = { x0: 7.1, x1: 8.9, z0: -40.9, z1: -32.7, y: WASSER_Y + 0.66 };
/** Wo die Fähre liegt, wo die Fährfrau wartet und von wo aus man einsteigt. */
export const BOOT_ORT: [number, number] = [9.95, -38.4];
export const FRAU_ORT: [number, number] = [6.3, -32.0];
export const EINSTIEG = { vorn: [8.4, -39.2] as [number, number], hinten: [8.4, -36.9] as [number, number] };

const weichMax = (a: number, b: number, k: number): number => 0.5 * (a + b + Math.sqrt((a - b) * (a - b) + k * k));

/** Talflanke: unten sanft, dann steil, ganz oben läuft sie zu einem Kamm aus. */
function flanke(a: number): number {
  if (a <= 40) return 0.011 * a * a;
  const d = a - 40;
  return 17.6 + 0.88 * d - 0.0055 * d * d;
}

export function hoehe(x: number, z: number): number {
  const ax = Math.abs(x);
  let h = flanke(ax);
  const s = Math.max(0, z - 24);
  h += s < 30 ? 0.012 * s * s : 10.8 + 0.72 * (s - 30) - 0.0045 * (s - 30) * (s - 30);
  h += Math.sin(x * 0.13 + 1.7) * Math.cos(z * 0.11 + 0.3) * 0.7;
  h += Math.sin(x * 0.31 + z * 0.17) * 0.3 + Math.sin(x * 0.71 - z * 0.53) * 0.09;
  h += 1.6 * Math.exp(-((x + 17) ** 2 + (z + 24) ** 2) / 50);
  // Kämme und Mulden an den Hängen, ausserhalb des begehbaren Tals
  const aussen = glatt(34, 64, Math.max(ax, z - 8));
  if (aussen > 0) h += aussen * (Math.sin(z * 0.085 + x * 0.04) * 4.5 + Math.sin(z * 0.21 - x * 0.13) * 1.8 + Math.sin(x * 0.17 + z * 0.05) * 1.4);
  // Die Talsohle sinkt nie unter den Wasserspiegel
  h = weichMax(h, -0.12, 0.4);
  const see = glatt(-30, -44, z) * (1 - glatt(26, 46, ax));
  h = misch(h, -2.6, Math.max(see, glatt(-46, -72, z)));
  h -= 0.5 * (1 - glatt(0.9, 2.6, bachAbstand(x, z)));
  return h;
}

BR.yA = hoehe(BR.x - BR.qx * BR.L, BR.z - BR.qz * BR.L);
BR.yB = hoehe(BR.x + BR.qx * BR.L, BR.z + BR.qz * BR.L);

/** Höhe des Brückenbogens an der Stelle s (von -L bis L). */
function brueckeY(s: number): number {
  const t = klemme(s / BR.L, -1, 1);
  return misch(BR.yA, BR.yB, (t + 1) / 2) + 0.62 * (1 - t * t) + 0.06;
}

const aufSteg = (x: number, z: number, rand: number): boolean =>
  x > STEG.x0 + rand && x < STEG.x1 - rand && z > STEG.z0 + rand && z < STEG.z1 + 0.5;

/** Das andere Ufer steigt hinter dem See sanft an. */
function fernUfer(x: number, z: number): number {
  const d = -124 - z;
  return -1.4 + glatt(-2, 9, d) * 2.2 + Math.max(0, d - 6) * 0.17 * (0.5 + rausch(x * 0.02, z * 0.03)) + Math.sin(x * 0.045) * 0.9 * glatt(4, 30, d);
}

// ---------- Farben ----------

const F = (hex: string) => new THREE.Color(hex);
const glsl = (hex: string): string => {
  const c = F(hex);
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
};
const WEISS = new THREE.Color(1, 1, 1);
const GRAS_DUNKEL = F('#43723a'), GRAS_HELL = F('#7ea548'), GRAS_TROCKEN = F('#9d9c55'), GRAS_SATT = F('#4f9046');
const WALDBODEN = F('#465f37'), FELS = F('#7e786f'), FELS_HELL = F('#9a958c');
const SAND = F('#cbbd95'), SEEGRUND = F('#56645c');

/** Farbe des Grases an einem Ort: grosse Flecken, kleine Flecken, trockene Stellen. */
function grasFarbe(x: number, z: number, c: THREE.Color): THREE.Color {
  const gross = fbm(x * 0.09 + 3.1, z * 0.09 - 1.7), klein = rausch(x * 0.35 + 9.2, z * 0.35 + 4.4);
  c.copy(GRAS_DUNKEL).lerp(GRAS_HELL, glatt(0.25, 0.75, gross * 0.7 + klein * 0.3));
  c.lerp(GRAS_TROCKEN, glatt(0.5, 0.75, fbm(x * 0.05 - 7, z * 0.05 + 2)) * 0.5);
  c.lerp(GRAS_SATT, (1 - glatt(1.5, 5, bachAbstand(x, z))) * 0.55);
  return c;
}

// Stimmung: schlafend (grau, neblig) und erwacht (goldenes Licht)
const NEBEL_SCHLAF = F('#7c8799'), NEBEL_WACH = F('#f2dcba');
const DUNST_SCHLAF = F('#9ba5b4'), DUNST_WACH = new THREE.Color(1.5, 1.08, 0.66);
const SONNE_SCHLAF = F('#c9d2e2'), SONNE_WACH = F('#ffe0b0');
const HIMMEL_SCHLAF = F('#a9b4c9'), HIMMEL_WACH = F('#bcd5ff');
const BODEN_SCHLAF = F('#6d7280'), BODEN_WACH = F('#b39a72');
const GEGEN_SCHLAF = F('#97a3ba'), GEGEN_WACH = F('#a8c2ff');

const MITTE = new THREE.Vector3(0, 0, -2);

// ---------- Schattierungen ----------

/** Der Boden bekommt Wege und ein Bachbett. Deren Lage steht in einer kleinen Karte. */
const bodenZusatz = (karte: THREE.Texture): Zusatz => ({
  name: 'boden',
  uniforms: { uKarte: { value: karte } },
  kopf: /* glsl */ `uniform sampler2D uKarte;`,
  farbe: /* glsl */ `
    vec4 karte = texture2D(uKarte, (vWelt.xz - vec2(-44.0, -52.0)) / vec2(88.0, 104.0));
    float rGrob = fbm(vWelt.xz * 0.9);
    float rFein = weich(vWelt.xz * 5.0);
    float wegD = karte.r * 4.0 + (rGrob - 0.5) * 0.9 + (rFein - 0.5) * 0.25;
    float bachD = karte.g * 4.0 + (rGrob - 0.5) * 0.6;
    float bett = 1.0 - smoothstep(0.75, 1.5, bachD);
    if (bett > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, ${glsl('#6f6a5c')} * (0.75 + 0.5 * weich(vWelt.xz * 7.0)), bett * 0.92);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${glsl('#6b5236')}, (1.0 - smoothstep(0.85, 1.75, wegD)) * 0.5);
    float weg = 1.0 - smoothstep(0.68, 1.0, wegD);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${glsl('#c4a878')} * (0.84 + 0.3 * rFein), weg);
    if (max(weg, bett) > 0.0) {
      float kiesel = smoothstep(0.74, 0.82, weich(vWelt.xz * 12.0)) * max(weg, bett);
      diffuseColor.rgb = mix(diffuseColor.rgb, ${glsl('#b5ad9f')}, kiesel * 0.55);
    }
  `,
});

const HIMMEL_FS = /* glsl */ `
uniform float uZeit;
varying vec3 vR;
${KOPF}
void main() {
  vec3 r = normalize(vR);
  vec3 c = himmelGrund(r);
  float s = max(dot(r, uSonne), 0.0);
  // Sonnenscheibe: hinter dem Nebel nur ein bleicher Fleck, im erwachten Tal gleissend
  float scheibe = smoothstep(0.99935, 0.99965, s);
  c += mix(vec3(0.3, 0.31, 0.34), vec3(9.0, 6.4, 3.4), uGlobal) * scheibe;
  // Wolken: schlafend eine geschlossene Decke, erwacht einzelne helle Bänke
  float hy = max(r.y, 0.0);
  vec2 p = r.xz / (hy + 0.14) * 0.9 + vec2(uZeit * 0.004, uZeit * 0.0015);
  // leicht verbogen, damit die Bänke nicht gleichförmig wirken
  p += 0.45 * vec2(weichRausch(p * 0.6 + 3.1).x, weichRausch(p * 0.6 - 7.7).x);
  float n = 0.5 + 1.05 * wolkig(p * 1.1);
  float decke = mix(smoothstep(0.22, 0.62, n), smoothstep(0.54, 0.8, n), uGlobal);
  decke *= smoothstep(0.015, 0.16, r.y);
  float dick = smoothstep(0.45, 0.85, n);
  vec3 wolke = mix(vec3(0.27, 0.3, 0.36) * mix(1.15, 0.8, dick), vec3(1.0, 0.95, 0.9) * mix(1.15, 0.78, dick), uGlobal);
  wolke += vec3(1.0, 0.55, 0.25) * pow(s, 5.0) * 0.9 * uGlobal;
  wolke = mix(wolke, uNebelFarbe, (1.0 - smoothstep(0.0, 0.3, r.y)) * 0.7);
  c = mix(c, wolke, decke * mix(0.85, 0.9, uGlobal));
  gl_FragColor = vec4(c, 1.0);
  ${AUSGABE}
}`;

const WELT_VS = /* glsl */ `
varying vec3 vWelt;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWelt = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const SEE_FS = /* glsl */ `
uniform float uZeit;
uniform sampler2D uTiefe;
varying vec3 vWelt;
${KOPF}
// Die Wellen liegen in drei Lagen: lange Kämme quer zum Wind, kürzere dazwischen, feines Gekräusel
const mat2 W1 = mat2(0.42, -0.27, 0.2, 1.15);
const mat2 W2 = mat2(1.2, 0.8, -0.55, 2.9);
const mat2 W3 = mat2(3.1, 2.2, -2.6, 4.3);
void main() {
  vec2 p = vWelt.xz;
  float boden = texture2D(uTiefe, (p - vec2(-96.0, -160.0)) / 192.0).r * 6.0 - 3.0;
  float tiefe = max(${WASSER_Y.toFixed(2)} - boden, 0.0);
  float w = wachAn(p);
  vec3 v = vWelt - cameraPosition;
  float d = length(v);
  v /= d;
  float t = uZeit;
  // Die Wellen stören die Spiegelrichtung. In der Ferne wird der See ruhiger, damit nichts flimmert.
  float ruhe = 1.0 / (1.0 + d * 0.035);
  vec3 wa = weichRausch(W1 * p + vec2(t * 0.06, t * 0.2));
  vec3 wb = weichRausch(W2 * p + vec2(-t * 0.1, t * 0.36));
  vec3 wc = weichRausch(W3 * p + vec2(t * 0.45, -t * 0.3));
  vec2 gef = wa.yz * W1 + 0.45 * (wb.yz * W2);
  vec2 gefFein = wc.yz * W3 * ruhe;
  vec2 neig = (gef + 0.12 * gefFein) * (0.05 * ruhe);
  vec3 n = normalize(vec3(-neig.x, 1.0, -neig.y));
  vec3 r = reflect(v, n);
  r.y = abs(r.y) + 0.015;
  r = normalize(r);
  float fres = 0.035 + 0.965 * pow(1.0 - max(dot(-v, n), 0.0), 5.0);
  vec3 spiegel = himmelGrund(r);
  // Der Wald am anderen Ufer spiegelt sich im See: Wo der gespiegelte Blick unter den Wipfeln ankommt, wird es dunkel
  float bis = (vWelt.z + 128.0) / max(-r.z, 0.02);
  float quer = vWelt.x + r.x * bis;
  float wipfel = 5.0 + 6.0 * rausch(vec2(quer * 0.22, 3.0)) + 3.5 * rausch(vec2(quer * 0.9, 7.0));
  float imWald = (1.0 - smoothstep(wipfel * 0.55, wipfel, r.y * bis)) * step(0.0, bis) * smoothstep(0.0, 0.15, -r.z);
  vec3 wald = mix(vec3(0.1, 0.115, 0.14), vec3(0.03, 0.085, 0.05), uGlobal);
  wald = mix(wald, spiegel, 0.22 + 0.3 * (1.0 - exp(-bis * 0.012)));
  spiegel = mix(spiegel, wald, imWald * mix(0.4, 0.92, uGlobal));
  vec3 flach = mix(vec3(0.15, 0.175, 0.21), vec3(0.09, 0.33, 0.33), w);
  vec3 tief = mix(vec3(0.045, 0.06, 0.085), vec3(0.012, 0.085, 0.15), w);
  vec3 c = mix(flach, tief, smoothstep(0.0, 1.5, tiefe));
  c = mix(c, spiegel, fres);
  // Sonnenglanz: viele kleine Funken auf feinem Gekräusel statt eines grossen Flecks
  vec2 funken = neig * 1.3 + gefFein * (0.02 * ruhe);
  vec3 nf = normalize(vec3(-funken.x, 1.0, -funken.y));
  vec3 rf = reflect(v, nf);
  float sonne = max(dot(rf, uSonne), 0.0);
  float glanz = pow(sonne, 900.0) * 1.0 + pow(sonne, 90.0) * 0.045;
  c += mix(vec3(0.2, 0.21, 0.23), vec3(5.2, 3.9, 2.1), uGlobal) * glanz;
  // Schaum, wo das Wasser ans Ufer läuft
  float welle = weich(p * 2.4 + vec2(t * 0.2, -t * 0.15));
  float saum = 0.2 + 0.07 * sin(t * 0.7 + p.x * 0.5 + p.y * 0.3);
  float schaum = (1.0 - smoothstep(0.04, saum, tiefe + (welle - 0.5) * 0.1)) * smoothstep(0.0, 0.03, tiefe);
  c = mix(c, mix(vec3(0.36, 0.39, 0.44), vec3(0.95, 0.97, 0.95), max(w, uGlobal)), schaum * 0.6);
  float alpha = smoothstep(0.0, 0.1, tiefe) * mix(0.78, 1.0, max(fres, smoothstep(0.3, 1.6, tiefe)));
  gl_FragColor = vec4(nebel(c, vWelt, w, 1.0), alpha);
  ${AUSGABE}
}`;

const BACH_FS = /* glsl */ `
uniform float uZeit;
uniform float uFortschritt;
varying vec3 vWelt;
varying vec2 vUv;
${KOPF}
void main() {
  if (vUv.y > uFortschritt) discard;
  float w = wachAn(vWelt.xz);
  float hell = max(w, uGlobal);
  float mitte = smoothstep(0.0, 0.28, vUv.x) * (1.0 - smoothstep(0.72, 1.0, vUv.x));
  float fl = weich(vec2(vUv.x * 5.0, vUv.y * 70.0 - uZeit * 1.7));
  float fl2 = weich(vec2(vUv.x * 9.0 + 3.0, vUv.y * 150.0 - uZeit * 2.8));
  vec3 c = mix(vec3(0.03, 0.2, 0.25), vec3(0.1, 0.42, 0.46), fl);
  c = mix(vec3(0.1, 0.12, 0.15), c, hell);
  // helle Fäden, wo das Wasser schnell fliesst, und Schaum am Rand
  c += vec3(0.75, 0.85, 0.9) * smoothstep(0.6, 0.85, fl * 0.55 + fl2 * 0.5) * (0.25 + 0.75 * hell);
  c = mix(vec3(0.8, 0.88, 0.9) * (0.4 + 0.6 * hell), c, smoothstep(0.0, 0.5, mitte + (fl2 - 0.5) * 0.3));
  vec3 v = normalize(vWelt - cameraPosition);
  c += himmelGrund(reflect(v, vec3(0.0, 1.0, 0.0))) * 0.25 * pow(1.0 - max(-v.y, 0.0), 3.0);
  float spitze = 1.0 - smoothstep(uFortschritt - 0.025, uFortschritt, vUv.y);
  float ende = 1.0 - smoothstep(0.8, 0.91, vUv.y);
  gl_FragColor = vec4(nebel(c, vWelt, w, 1.0), 0.88 * smoothstep(0.0, 0.2, mitte) * spitze * ende);
  ${AUSGABE}
}`;

// ---------- Körper ----------

function nadelbaum(saat: number, schlank: number): THREE.BufferGeometry {
  const teile: THREE.BufferGeometry[] = [];
  teile.push(verlauf(new THREE.CylinderGeometry(0.1, 0.2, 1.4, 6).translate(0, 0.7, 0), '#44362b', '#6b5645'));
  const stufen = 5, c = new THREE.Color();
  for (let i = 0; i < stufen; i++) {
    const t = i / (stufen - 1);
    const r = misch(1.08, 0.36, t) * schlank, hh = misch(1.4, 1.0, t);
    const g = new THREE.ConeGeometry(r, hh, 8, 1).translate(0, hh / 2, 0);
    zittere(g, 0.075, saat * 13 + i);
    g.rotateY(i * 1.3 + saat).rotateZ((hash2(saat, i) - 0.5) * 0.1).translate(0, 0.78 + t * 2.95, 0);
    c.set('#2d5638').lerp(F('#5d9a56'), t);
    teile.push(verlauf(g, c.clone().multiplyScalar(1.15), c.clone().multiplyScalar(0.78)));
  }
  return verbinde(teile);
}

function laubbaum(saat: number): THREE.BufferGeometry {
  const r = zufall(saat * 71 + 5);
  const teile: THREE.BufferGeometry[] = [];
  teile.push(verlauf(zittere(new THREE.CylinderGeometry(0.12, 0.26, 2.1, 6, 3).translate(0, 1.05, 0), 0.04, saat), '#4a3a2e', '#7a614b'));
  for (let i = 0; i < 6; i++) {
    const w = (i / 5) * Math.PI * 2 + r() * 0.8;
    const mitte = i === 5;
    const rad = mitte ? 1.15 : 0.7 + r() * 0.35;
    const g = zittere(new THREE.IcosahedronGeometry(rad, 1), 0.13, saat * 7 + i);
    g.scale(1, 0.85, 1).translate(mitte ? 0 : Math.cos(w) * 0.85, mitte ? 3.2 : 2.45 + r() * 0.6, mitte ? 0 : Math.sin(w) * 0.85);
    teile.push(verlauf(g, '#5a8f3c', '#c2d766'));
  }
  return verbinde(teile);
}

function fels(saat: number): THREE.BufferGeometry {
  const g = zittere(new THREE.IcosahedronGeometry(0.62, 1), 0.15, saat);
  g.scale(1, 0.72, 0.85);
  return decke(verlauf(g, '#625e59', '#a39e94'), '#6f8f4a', 0.72, 0.75);
}

/** Ein Büschel aus fünf gebogenen Halmen. */
function grasbueschel(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], nor: number[] = [];
  const halm = (w: number, hoch: number, breit: number, bieg: number, versatz: number) => {
    const c = Math.cos(w), s = Math.sin(w);
    const punkt = (seite: number, t: number): number[] => {
      const b = breit * (1 - t * 0.85) * seite, aus = versatz + bieg * t * t;
      return [c * aus - s * b, hoch * t, s * aus + c * b];
    };
    const ecken = [punkt(-1, 0), punkt(1, 0), punkt(-1, 0.5), punkt(1, 0.5), punkt(0, 1)];
    const f = [0.7, 0.7, 0.95, 0.95, 1.28];
    for (const i of [0, 1, 3, 0, 3, 2, 2, 3, 4]) {
      pos.push(...ecken[i]);
      col.push(f[i] * 0.93, f[i], f[i] * 0.8);
      nor.push(0, 1, 0);
    }
  };
  halm(0.3, 0.3, 0.03, 0.15, 0.05);
  halm(1.5, 0.22, 0.028, 0.13, 0.1);
  halm(2.7, 0.34, 0.03, 0.12, 0.03);
  halm(3.9, 0.2, 0.026, 0.14, 0.12);
  halm(5.2, 0.27, 0.028, 0.16, 0.08);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Blüte mit fünf Blättern und heller Mitte. Die Farbe kommt später dazu. */
function bluete(r: number, hoch: number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], nor: number[] = [];
  const ecke = (x: number, y: number, z: number, f: number[]) => {
    pos.push(x, y, z);
    col.push(f[0], f[1], f[2]);
    nor.push(0, 1, 0);
  };
  const innen = [0.78, 0.78, 0.78], aussen = [1.1, 1.1, 1.1], kern = [1.0, 0.72, 0.2];
  for (let k = 0; k < 5; k++) {
    const w = (k / 5) * Math.PI * 2, b = 0.5;
    const sp = [Math.cos(w) * r, hoch + r * 0.38, Math.sin(w) * r];
    const li = [Math.cos(w - b) * r * 0.62, hoch + r * 0.2, Math.sin(w - b) * r * 0.62];
    const re = [Math.cos(w + b) * r * 0.62, hoch + r * 0.2, Math.sin(w + b) * r * 0.62];
    ecke(0, hoch, 0, innen); ecke(li[0], li[1], li[2], aussen); ecke(sp[0], sp[1], sp[2], aussen);
    ecke(0, hoch, 0, innen); ecke(sp[0], sp[1], sp[2], aussen); ecke(re[0], re[1], re[2], aussen);
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, b = ((k + 1) / 6) * Math.PI * 2, q = r * 0.3, y = hoch + r * 0.16;
    ecke(0, y + r * 0.08, 0, kern); ecke(Math.cos(a) * q, y, Math.sin(a) * q, kern); ecke(Math.cos(b) * q, y, Math.sin(b) * q, kern);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

function stiel(hoch: number): THREE.BufferGeometry {
  const s = faerbe(new THREE.CylinderGeometry(0.011, 0.017, hoch, 4).translate(0, hoch / 2, 0), '#5f8f3e');
  const blatt = new THREE.BufferGeometry();
  blatt.setAttribute('position', new THREE.Float32BufferAttribute([0, hoch * 0.3, 0, 0.13, hoch * 0.5, 0.03, 0.03, hoch * 0.42, -0.05], 3));
  return verbinde([s, faerbe(blatt, '#6fa047')]);
}

interface Platz {
  x: number;
  y: number;
  z: number;
  s: number;
  sy?: number;
  rot: number;
  neig?: number;
  farbe?: THREE.Color;
}

// ---------- Die Welt ----------

export class Welt {
  scene = new THREE.Scene();
  gelaende!: THREE.Mesh;
  /** Alles, worauf man tippen kann, um dorthin zu gehen */
  klickbar: THREE.Object3D[] = [];
  /** Baumkronen und grosse Felsen als Säulen: Sie können der Kamera die Sicht nehmen */
  hindernisse: { x: number; z: number; r: number; y0: number; y1: number }[] = [];
  globalZiel = 0;
  /** Geglätteter Wachheitsgrad pro weckbarem Ding, 0 bis 1 */
  wach: Record<string, number> = {};
  schein = scheinTextur();
  boot!: Boot;
  faehrfrau!: Figur;
  atemRing!: THREE.Mesh;
  zielRing!: THREE.Mesh;

  private wachZiel: Record<string, number> = {};
  /** Zielwerte der Flecken: [Radius, Stärke] */
  private fleckZiel: number[][] = [];
  private sonne!: THREE.DirectionalLight;
  private himmelLicht!: THREE.HemisphereLight;
  private gegenLicht!: THREE.DirectionalLight;
  private himmel!: THREE.Mesh;
  private gras!: THREE.InstancedMesh;
  private grasVoll = 0;
  private marken: { id: string; sprite: THREE.Sprite }[] = [];
  private ortSaeulen: THREE.Sprite[] = [];
  private schwaden: { s: THREE.Sprite; x: number; z: number; v: number; g: number }[] = [];
  private laternen: { mat: THREE.Material; glanz: THREE.Sprite }[] = [];
  private krone = new THREE.Group();
  private bruecke = new THREE.Group();
  private bachMat!: THREE.ShaderMaterial;
  private quellWasser!: THREE.Mesh;
  private perlen: THREE.Mesh[] = [];
  private wiesenMat: THREE.Material[] = [];
  private staub!: THREE.Points;
  private gluehen!: THREE.Points;
  private goldstaub!: THREE.Points;
  private voegel: { g: THREE.Group; r: number; h: number; p: number; v: number }[] = [];
  private falter: { g: THREE.Group; x: number; z: number; p: number; v: number }[] = [];
  private gipfelGlanz!: THREE.Sprite;
  private blumen!: THREE.InstancedMesh;
  private blumenStiele!: THREE.InstancedMesh;
  private blumenAnzahl = 0;
  private wachsend: { i: number; t: number; x: number; z: number; s: number; r: number }[] = [];
  private mobil: boolean;
  private rnd = zufall(7);
  private farbe = new THREE.Color();

  constructor(mobil: boolean) {
    this.mobil = mobil;
    for (let i = 0; i < ANZAHL_FLECKEN; i++) {
      const w = WECKBAR[i];
      const o = ORTE[i - WECKBAR.length];
      u.uFlecken.value[i].set(w ? w.x : o.x, w ? w.z : o.z, w ? w.radius : 6, 0);
      this.fleckZiel.push([w ? w.radius : 6, 0]);
    }
    for (const w of WECKBAR) {
      this.wach[w.id] = 0;
      this.wachZiel[w.id] = 0;
    }
    this.baueLicht();
    this.baueHimmel();
    this.baueGelaende();
    this.baueWasser();
    this.bauePflanzen();
    this.baueOrte();
    this.baueWeckbares();
    this.baueBruecke();
    this.baueSteg();
    this.baueFerne();
    this.baueLuft();
    this.baueZeiger();
  }

  /** Dieselbe Rechnung wie in der Schattierung, für Dinge, die im Code gesteuert werden. */
  wachAn(x: number, z: number): number {
    const g = u.uGlobal.value;
    let w = g * g * 0.85;
    const wob = Math.sin(x * 0.45) * Math.cos(z * 0.38) * 1.6 + Math.sin(x * 1.3 + z * 0.9) * 0.5;
    for (const s of u.uFlecken.value) {
      const d = Math.hypot(x - s.x, z - s.y) + wob;
      w = Math.max(w, s.w * (1 - glatt(s.z * 0.5, s.z, d)));
    }
    return klemme(w, 0, 1);
  }

  /** Höhe von Brücke oder Steg an diesem Ort, sonst -Infinity. */
  private plattform(x: number, z: number): number {
    if (aufSteg(x, z, -0.05)) return STEG.y;
    if (this.wachZiel.bruecke) {
      const dx = x - BR.x, dz = z - BR.z;
      const s = dx * BR.qx + dz * BR.qz, t = dx * BR.qz - dz * BR.qx;
      if (Math.abs(s) < BR.L + 0.25 && Math.abs(t) < BR.breit) return brueckeY(s);
    }
    return -Infinity;
  }

  /** Wie weit der Blick von a nach b frei ist, als Anteil der Strecke (1 = ganz frei). */
  freieSicht(a: THREE.Vector3, b: THREE.Vector3): number {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const A = dx * dx + dz * dz;
    if (A < 1e-6) return 1;
    let frei = 1;
    for (const h of this.hindernisse) {
      const fx = a.x - h.x, fz = a.z - h.z;
      const B = 2 * (fx * dx + fz * dz), C = fx * fx + fz * fz - h.r * h.r;
      const D = B * B - 4 * A * C;
      if (D <= 0) continue;
      const w = Math.sqrt(D);
      let t0 = Math.max(0, (-B - w) / (2 * A)), t1 = Math.min(1, (-B + w) / (2 * A));
      if (t0 >= t1) continue;
      // Innerhalb dieses Stücks: Liegt die Strecke auch auf der Höhe der Krone?
      if (Math.abs(dy) > 1e-6) {
        const ta = (h.y0 - a.y) / dy, tb = (h.y1 - a.y) / dy;
        t0 = Math.max(t0, Math.min(ta, tb));
        t1 = Math.min(t1, Math.max(ta, tb));
      } else if (a.y < h.y0 || a.y > h.y1) continue;
      if (t0 < t1 && t0 < frei) frei = t0;
    }
    return frei;
  }

  /** Worauf man an diesem Ort steht: Boden, Brücke oder Steg. */
  bodenHoehe(x: number, z: number): number {
    return Math.max(hoehe(x, z), this.plattform(x, z));
  }

  begehbar(x: number, z: number): boolean {
    if (Math.abs(x) > 33 || z > 42 || z < -41) return false;
    if (aufSteg(x, z, 0.14)) return true;
    if (this.wachZiel.bruecke) {
      // Das Geländer der Brücke hält auf: Man betritt sie nur von ihren Enden her
      const dx = x - BR.x, dz = z - BR.z;
      const s = dx * BR.qx + dz * BR.qz, t = Math.abs(dx * BR.qz - dz * BR.qx);
      if (Math.abs(s) < BR.L - 0.15 && t > BR.breit - 0.13 && t < BR.breit + 0.45) return false;
    }
    // Nur am See versperrt Wasser den Weg. Senken im Tal bleiben begehbar.
    if (z > -29) return true;
    return hoehe(x, z) > WASSER_Y + 0.12;
  }

  // ---------- Aufbau ----------

  private baueLicht(): void {
    this.sonne = new THREE.DirectionalLight(0xffffff, 1);
    this.sonne.position.copy(MITTE).addScaledVector(u.uSonne.value, 130);
    this.sonne.target.position.copy(MITTE);
    this.sonne.castShadow = true;
    const s = this.sonne.shadow, k = s.camera, r = this.mobil ? 50 : 56;
    s.mapSize.set(this.mobil ? 1024 : 2048, this.mobil ? 1024 : 2048);
    k.left = -r;
    k.right = r;
    k.top = r;
    k.bottom = -r;
    k.near = 20;
    k.far = 260;
    s.bias = -0.0006;
    s.normalBias = 0.07;
    this.himmelLicht = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
    this.gegenLicht = new THREE.DirectionalLight(0xffffff, 0.5);
    this.gegenLicht.position.set(-60, 70, 90);
    this.scene.add(this.sonne, this.sonne.target, this.himmelLicht, this.gegenLicht);
  }

  /** 0 = einfach (ohne Schatten, weniger Gras), 1 = mittel, 2 = hoch */
  setzeQualitaet(stufe: number): void {
    this.sonne.castShadow = stufe > 0;
    this.gras.count = Math.floor(this.grasVoll * [0.45, 0.75, 1][stufe]);
  }

  private baueHimmel(): void {
    const m = eigenMaterial({
      vertexShader: `varying vec3 vR; void main() { vR = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: HIMMEL_FS,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.himmel = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), m);
    this.himmel.renderOrder = -10;
    this.himmel.frustumCulled = false;
    this.scene.add(this.himmel);
  }

  private baueGelaende(): void {
    const seg = this.mobil ? 150 : 220;
    const geo = new THREE.PlaneGeometry(2, 2, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    // In der Mitte ist das Netz fein, zu den Rändern hin wird es gröber
    const dehne = (a: number) => 112 * (0.62 * a + 0.38 * a * a * a);
    for (let i = 0; i < pos.count; i++) {
      const x = dehne(pos.getX(i)), z = dehne(pos.getZ(i)) - 8;
      pos.setXYZ(i, x, hoehe(x, z), z);
    }
    geo.computeVertexNormals();
    const nor = geo.attributes.normal;
    const farben = new Float32Array(pos.count * 3);
    const c = this.farbe;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), h = pos.getY(i), ax = Math.abs(x);
      const steil = 1 - nor.getY(i);
      const n = fbm(x * 0.13 + 1.3, z * 0.13 + 7.7);
      grasFarbe(x, z, c);
      c.lerp(WALDBODEN, glatt(13, 26, Math.max(ax, z - 14)) * 0.6);
      c.lerp(FELS, glatt(0.22, 0.42, steil + (n - 0.5) * 0.22));
      c.lerp(FELS_HELL, glatt(36, 56, h + n * 10) * 0.7);
      if (z < -24) {
        c.lerp(SAND, 1 - glatt(WASSER_Y + 0.12, WASSER_Y + 0.8, h + (n - 0.5) * 0.3));
        c.lerp(SEEGRUND, 1 - glatt(WASSER_Y - 1.3, WASSER_Y - 0.15, h));
      }
      farben[i * 3] = c.r;
      farben[i * 3 + 1] = c.g;
      farben[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(farben, 3));

    // Karte mit dem Abstand zu Weg und Bach, damit deren Ränder scharf bleiben
    const k = 256, daten = new Uint8Array(k * k * 4);
    for (let j = 0; j < k; j++) {
      for (let i = 0; i < k; i++) {
        const x = -44 + ((i + 0.5) / k) * 88, z = -52 + ((j + 0.5) / k) * 104, a = (j * k + i) * 4;
        daten[a] = Math.min(255, (wegAbstand(x, z) / 4) * 255);
        daten[a + 1] = Math.min(255, (bachAbstand(x, z) / 4) * 255);
        daten[a + 3] = 255;
      }
    }
    const karte = new THREE.DataTexture(daten, k, k, THREE.RGBAFormat);
    karte.magFilter = karte.minFilter = THREE.LinearFilter;
    karte.needsUpdate = true;

    this.gelaende = new THREE.Mesh(geo, wachMaterial({ vertexColors: true, detail: 1, zusatz: bodenZusatz(karte) }));
    this.gelaende.receiveShadow = true;
    this.scene.add(this.gelaende);
    this.klickbar.push(this.gelaende);
  }

  private baueWasser(): void {
    // Tiefenkarte des Sees: Wie hoch liegt der Grund unter jedem Punkt?
    const k = 384, daten = new Uint8Array(k * k);
    for (let j = 0; j < k; j++) {
      for (let i = 0; i < k; i++) {
        const x = -96 + ((i + 0.5) / k) * 192, z = -160 + ((j + 0.5) / k) * 192;
        const h = z < -122 ? fernUfer(x, z) : hoehe(x, z);
        daten[j * k + i] = klemme(((h + 3) / 6) * 255, 0, 255);
      }
    }
    const tiefe = new THREE.DataTexture(daten, k, k, THREE.RedFormat);
    tiefe.magFilter = tiefe.minFilter = THREE.LinearFilter;
    tiefe.needsUpdate = true;

    const see = new THREE.Mesh(
      new THREE.PlaneGeometry(700, 320).rotateX(-Math.PI / 2),
      eigenMaterial({ uniforms: { uTiefe: { value: tiefe } }, vertexShader: WELT_VS, fragmentShader: SEE_FS, transparent: true, depthWrite: false }),
    );
    see.position.set(0, WASSER_Y, -184);
    see.renderOrder = -2;
    this.scene.add(see);

    // Der Bach als Band entlang seines Laufs
    const lauf = kurve(BACH_PUNKTE, 24), n = lauf.length - 1;
    const p: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const a = lauf[i], vor = lauf[Math.min(n, i + 1)], nach = lauf[Math.max(0, i - 1)];
      const tx = vor[0] - nach[0], tz = vor[1] - nach[1], l = Math.hypot(tx, tz);
      const nx = -tz / l, nz = tx / l;
      const b = 0.78 + 0.14 * Math.sin(i * 0.45);
      const y = Math.max(hoehe(a[0], a[1]) + 0.24, WASSER_Y + 0.04);
      p.push(a[0] - nx * b, y, a[1] - nz * b, a[0] + nx * b, y, a[1] + nz * b);
      uv.push(0, i / n, 1, i / n);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.bachMat = this.bachMaterial(0);
    const bach = new THREE.Mesh(g, this.bachMat);
    bach.renderOrder = -1;
    this.scene.add(bach);
  }

  private bachMaterial(fortschritt: number): THREE.ShaderMaterial {
    return eigenMaterial({
      uniforms: { uFortschritt: { value: fortschritt } },
      vertexShader: WELT_VS,
      fragmentShader: BACH_FS,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  private setze(geo: THREE.BufferGeometry, mat: THREE.Material, liste: Platz[], schatten = false): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, liste.length));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    liste.forEach((o, i) => {
      e.set(o.neig ?? 0, o.rot, 0, 'YXZ');
      q.setFromEuler(e);
      m.compose(p.set(o.x, o.y, o.z), q, s.set(o.s, o.sy ?? o.s, o.s));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, o.farbe ?? WEISS);
    });
    mesh.count = liste.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = schatten;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return mesh;
  }

  /** Sammelt Plätze, bis genug beisammen sind. fn gibt null zurück, wenn ein Ort nicht passt. */
  private sammle(anzahl: number, fn: () => Platz | null): Platz[] {
    const liste: Platz[] = [];
    for (let i = 0; i < anzahl * 6 && liste.length < anzahl; i++) {
      const o = fn();
      if (o) liste.push(o);
    }
    return liste;
  }

  private bauePflanzen(): void {
    const r = this.rnd;
    const frei = (x: number, z: number, rand: number) => wegAbstand(x, z) > rand && bachAbstand(x, z) > rand + 0.8 && hoehe(x, z) > WASSER_Y + 0.4;
    const fern = (x: number, z: number) =>
      Math.hypot(x + 7, z - 13) > 5.5 && Math.hypot(x + 17, z + 24) > 5.5 && Math.hypot(x - 8, z + 34) > 7.5 && Math.hypot(x - 16, z + 10) > 9 && Math.hypot(x + 22, z + 4) > 3;
    const ton = (stark: number) => {
      const t = 1 - stark / 2 + r() * stark;
      return new THREE.Color(t, t * (0.94 + r() * 0.12), t * (0.9 + r() * 0.2));
    };

    // Nadelbäume an den Hängen, in zwei Wuchsformen
    const nadel = wachMaterial({ vertexColors: true, kantig: true, wind: 0.012 });
    const proForm = this.mobil ? 150 : 250;
    [nadelbaum(1, 1), nadelbaum(2, 0.78)].forEach((geo, form) => {
      this.setze(geo, nadel, this.sammle(proForm, () => {
        const x = (r() * 2 - 1) * 88, z = -64 + r() * 150;
        const hang = Math.abs(x) > (z > 26 ? 19 : 13.5) + r() * 9;
        if (!hang || !frei(x, z, 2) || !fern(x, z) || hoehe(x, z) > 54) return null;
        const s = 0.9 + r() * 0.95, sy = (0.9 + r() * 0.95) * (form ? 1.25 : 1), y = hoehe(x, z) - 0.15;
        if (Math.abs(x) < 62 && z < 72) this.hindernisse.push({ x, z, r: 0.75 * s, y0: y + 0.9 * sy, y1: y + 3.5 * sy });
        return { x, y, z, s, sy, rot: r() * 6.28, neig: (r() - 0.5) * 0.08, farbe: ton(0.4) };
      }), true);
    });

    // Laubbäume im Hain. Sie stehen hinter der Mitte, damit sie die Figur nicht verdecken
    const laub = wachMaterial({ vertexColors: true, kantig: true, wind: 0.02 });
    [laubbaum(1), laubbaum(2)].forEach((geo) => {
      this.setze(geo, laub, this.sammle(9, () => {
        const w = Math.PI + r() * Math.PI * 1.15 - 0.25, d = 3.5 + r() * 7;
        const x = 16.5 + Math.cos(w) * d, z = -10.5 + Math.sin(w) * d;
        if (!frei(x, z, 1.6)) return null;
        const s = 0.9 + r() * 0.7, y = hoehe(x, z) - 0.1;
        this.hindernisse.push({ x, z, r: 1.6 * s, y0: y + 1.5 * s, y1: y + 4.3 * s });
        return { x, y, z, s, rot: r() * 6.28, farbe: ton(0.3) };
      }), true);
    });

    // Felsen
    const stein = wachMaterial({ vertexColors: true, kantig: true });
    [fels(1), fels(2), fels(3)].forEach((geo) => {
      this.setze(geo, stein, this.sammle(this.mobil ? 24 : 36, () => {
        const x = (r() * 2 - 1) * 60, z = -36 + r() * 96;
        if (!frei(x, z, 1.8) || !fern(x, z)) return null;
        const s = r() < 0.2 ? 1.6 + r() * 1.6 : 0.4 + r() * 0.9, sy = s * (0.6 + r() * 0.6), y = hoehe(x, z) - 0.08 * s;
        if (s > 1.5) this.hindernisse.push({ x, z, r: 0.6 * s, y0: y, y1: y + 0.45 * sy });
        return { x, y, z, s, sy, rot: r() * 6.28, neig: (r() - 0.5) * 0.4, farbe: ton(0.3) };
      }), true);
    });

    // Gras
    const c = this.farbe;
    const grasListe = this.sammle(this.mobil ? 16000 : 42000, () => {
      const x = (r() * 2 - 1) * 46, z = -37 + r() * 100;
      if (r() < 0.8 * glatt(18, 46, Math.max(Math.abs(x), z - 20))) return null;
      const h = hoehe(x, z);
      if (h < WASSER_Y + 0.3 || h > 26) return null;
      if (wegAbstand(x, z) < 0.95 + r() * 0.5 || bachAbstand(x, z) < 1.25 + r() * 0.5) return null;
      if (aufSteg(x, z, -0.3)) return null;
      const bs = (x - BR.x) * BR.qx + (z - BR.z) * BR.qz, bt = (x - BR.x) * BR.qz - (z - BR.z) * BR.qx;
      if (Math.abs(bs) < BR.L + 0.4 && Math.abs(bt) < BR.breit + 0.25) return null;
      grasFarbe(x, z, c).multiplyScalar(0.92 + r() * 0.3);
      const s = 0.85 + r() * 0.75;
      return { x, y: h - 0.02, z, s, sy: s * (0.7 + r() * 0.8), rot: r() * 6.28, farbe: c.clone() };
    });
    // Gemischte Reihenfolge, damit bei geringerer Qualität überall gleich viel Gras fehlt
    this.gras = this.setze(grasbueschel(), wachMaterial({ vertexColors: true, wind: 0.2, side: THREE.DoubleSide, normalOben: true }), grasListe);
    this.gras.frustumCulled = false;
    this.grasVoll = grasListe.length;

    // Blumenwiese (wächst erst, wenn sie geweckt ist)
    const farben = ['#f6c445', '#ee6f90', '#fbf6ea', '#b88ae6', '#ff9a52', '#f6c445', '#fbf6ea'].map((f) => F(f));
    const wiese = this.sammle(this.mobil ? 650 : 1150, () => {
      const w = r() * Math.PI * 2, d = Math.sqrt(r()) * 15;
      const x = 6 + Math.cos(w) * d, z = 8 + Math.sin(w) * d;
      if (!frei(x, z, 1.1)) return null;
      return { x, y: hoehe(x, z), z, s: 0.8 + r() * 0.7, rot: r() * 6.28, neig: (r() - 0.5) * 0.3, farbe: farben[Math.floor(r() * farben.length)] };
    });
    const stielMat = wachMaterial({ vertexColors: true, wind: 0.14, side: THREE.DoubleSide, normalOben: true });
    const bluetenMat = wachMaterial({ vertexColors: true, wind: 0.14, side: THREE.DoubleSide, normalOben: true, leuchten: 0.22 });
    this.wiesenMat = [stielMat, bluetenMat];
    for (const m of this.wiesenMat) eigen(m).uWachsen.value = 0.001;
    this.setze(stiel(0.3), stielMat, wiese.map((p) => ({ ...p, farbe: undefined }))).frustumCulled = false;
    this.setze(bluete(0.085, 0.3), bluetenMat, wiese).frustumCulled = false;

    // Atemblumen: wachsen bei jeder Meditation dort, wo man sitzt. Sie leuchten von sich aus.
    const leer = (geo: THREE.BufferGeometry, mat: THREE.Material): THREE.InstancedMesh => {
      const m = new THREE.InstancedMesh(geo, mat, 400);
      m.count = 0;
      m.frustumCulled = false;
      m.receiveShadow = true;
      this.scene.add(m);
      return m;
    };
    this.blumenStiele = leer(stiel(0.42), wachMaterial({ vertexColors: true, wind: 0.1, immer: 1, side: THREE.DoubleSide, normalOben: true }));
    this.blumen = leer(bluete(0.13, 0.42), wachMaterial({ vertexColors: true, wind: 0.1, immer: 1, leuchten: 0.7, side: THREE.DoubleSide, normalOben: true }));
  }

  static BLUMENFARBEN = ['#ffd45e', '#ff86a2', '#fff3da', '#c79cff', '#ffa962', '#8fe6cf'];

  blumeDazu(x: number, z: number, farbe: number, wachsen: boolean): void {
    if (this.blumenAnzahl >= 400) return;
    const i = this.blumenAnzahl++;
    const s = 0.8 + ((i * 37) % 10) / 12, rot = i * 2.4;
    this.blumen.setColorAt(i, F(Welt.BLUMENFARBEN[farbe % Welt.BLUMENFARBEN.length]));
    this.blumenStiele.setColorAt(i, WEISS);
    this.setzeBlume(i, x, z, wachsen ? 0.001 : s, rot);
    if (wachsen) this.wachsend.push({ i, t: 0, x, z, s, r: rot });
    this.blumen.count = this.blumenStiele.count = this.blumenAnzahl;
    this.blumen.instanceColor!.needsUpdate = true;
    this.blumenStiele.instanceColor!.needsUpdate = true;
  }

  private setzeBlume(i: number, x: number, z: number, s: number, rot: number): void {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, hoehe(x, z), z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)),
      new THREE.Vector3(s, s, s),
    );
    this.blumen.setMatrixAt(i, m);
    this.blumenStiele.setMatrixAt(i, m);
    this.blumen.instanceMatrix.needsUpdate = true;
    this.blumenStiele.instanceMatrix.needsUpdate = true;
  }

  private stelle<T extends THREE.Object3D>(ding: T, x: number, z: number, dy = 0, schatten = true): T {
    ding.position.set(x, hoehe(x, z) + dy, z);
    if (schatten) {
      ding.traverse((k) => {
        if ((k as THREE.Mesh).isMesh) k.castShadow = k.receiveShadow = true;
      });
    }
    this.scene.add(ding);
    return ding;
  }

  private glanz(farbe: string, groesse: number, kraft = 1): THREE.Sprite {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.schein, color: F(farbe).multiplyScalar(kraft), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    s.scale.setScalar(groesse);
    return s;
  }

  private baueOrte(): void {
    const [o1, o2] = ORTE;
    const stein = wachMaterial({ vertexColors: true, kantig: true });

    // Ort 1: der Steinkreis
    for (let i = 0; i < 7; i++) {
      const w = (i / 7) * Math.PI * 2 + 0.3, hoch = 1.5 + (i % 3) * 0.5;
      const g = zittere(new THREE.BoxGeometry(0.78, hoch, 0.5, 2, 3, 2).translate(0, hoch / 2, 0), 0.085, i);
      const s = new THREE.Mesh(decke(verlauf(g, '#5e5a55', '#a6a198'), '#6f8f4a', 0.86, 0.7), stein);
      s.rotation.set((hash2(i, 1) - 0.5) * 0.16, w * 3, (hash2(i, 2) - 0.5) * 0.16);
      this.stelle(s, o1.x + Math.cos(w) * 3.1, o1.z + Math.sin(w) * 3.1, -0.15);
    }
    const sitz = (saat: number) =>
      new THREE.Mesh(decke(verlauf(zittere(new THREE.CylinderGeometry(0.78, 0.9, 0.26, 9, 1), 0.04, saat), '#77726b', '#b0aba1'), '#7d9a55', 0.9, 0.35), stein);
    this.stelle(sitz(1), o1.x, o1.z, 0.05);
    this.stelle(sitz(2), o2.x, o2.z, 0.04);

    // Ort 2: der alte Baum
    const bx = -17, bz = -24, by = hoehe(bx, bz);
    const stamm = new THREE.CylinderGeometry(0.42, 0.95, 4.7, 11, 7).translate(0, 2.35, 0);
    const sp = stamm.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const t = sp.getY(i) / 4.7, w = Math.atan2(sp.getX(i), sp.getZ(i));
      const f = 1 + 0.6 * Math.pow(1 - t, 4) + 0.3 * Math.pow(1 - t, 3) * Math.sin(w * 5) + 0.08 * Math.sin(w * 3 + t * 6);
      sp.setX(i, sp.getX(i) * f + Math.sin(t * 2.4) * 0.22);
      sp.setZ(i, sp.getZ(i) * f);
    }
    const holzTeile = [verlauf(zittere(stamm, 0.03, 3), '#3f3027', '#7b6450')];
    const aeste: [number, number, number][] = [[0.9, 0.5, 0], [-0.8, 0.7, 0.4], [0.3, 0.6, -0.9], [-0.4, 0.5, 0.9], [0.7, 0.8, 0.7], [-0.6, 0.9, -0.5]];
    const hoch = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
    for (const [ax, ay, az] of aeste) {
      const richtung = new THREE.Vector3(ax, ay, az).normalize();
      const ast = new THREE.CylinderGeometry(0.06, 0.2, 3.1, 6, 2).translate(0, 1.55, 0);
      ast.applyQuaternion(q.setFromUnitVectors(hoch, richtung)).translate(0.14, 3.7, 0);
      holzTeile.push(verlauf(ast, '#5d4a3b', '#806954'));
    }
    const holz = new THREE.Mesh(verbinde(holzTeile), wachMaterial({ vertexColors: true, kantig: true }));
    holz.position.set(bx, by - 0.2, bz);
    this.hindernisse.push({ x: bx, z: bz, r: 0.95, y0: by, y1: by + 5 }, { x: bx, z: bz, r: 4.4, y0: by + 3.3, y1: by + 9.6 });
    holz.castShadow = holz.receiveShadow = true;
    this.scene.add(holz);

    // Goldene Krone: wächst erst, wenn der Baum geweckt ist
    const laub: THREE.BufferGeometry[] = [];
    const blatt = (x: number, y: number, z: number, rad: number, saat: number, unten: string, oben: string) => {
      const g = zittere(new THREE.IcosahedronGeometry(rad, 1), rad * 0.13, saat);
      g.scale(1, 0.82, 1).translate(x, y, z);
      laub.push(verlauf(g, unten, oben));
    };
    aeste.forEach(([ax, ay, az], i) => {
      blatt(ax * 2.5, ay * 2.3, az * 2.5, 1.5 + (i % 2) * 0.45, i, i % 3 === 1 ? '#8f9a3c' : '#b7882a', i % 3 === 1 ? '#d6d468' : '#f3d56c');
      blatt(ax * 1.5 + az * 0.9, ay * 1.5 + 1.2, az * 1.5 - ax * 0.9, 1.05, i + 10, '#a9862c', '#ecd277');
    });
    blatt(0, 1.7, 0, 2.2, 30, '#b08a2c', '#f6dc7a');
    const krone = new THREE.Mesh(verbinde(laub), wachMaterial({ vertexColors: true, kantig: true, wind: 0.012, leuchten: 0.1 }));
    krone.castShadow = krone.receiveShadow = true;
    this.krone.add(krone);
    this.krone.position.set(bx, by + 4.5, bz);
    this.krone.scale.setScalar(0.001);
    this.scene.add(this.krone);

    // Lichtsäulen zeigen die Orte der Stille von weitem
    for (const o of ORTE) {
      const s = this.glanz('#ffe6b0', 1, 1.4);
      s.scale.set(2.4, 17, 1);
      s.position.set(o.x, hoehe(o.x, o.z) + 7.5, o.z);
      this.scene.add(s);
      this.ortSaeulen.push(s);
    }
  }

  private baueWeckbares(): void {
    const stein = wachMaterial({ vertexColors: true, kantig: true });

    // Quelle
    const q = WECKBAR[0], qy = hoehe(q.x, q.z);
    for (let i = 0; i < 8; i++) {
      const w = (i / 8) * Math.PI * 2 + 0.2, gr = 0.34 + hash2(i, 5) * 0.2;
      const s = new THREE.Mesh(decke(verlauf(zittere(new THREE.IcosahedronGeometry(gr, 1), 0.07, i + 20), '#66625c', '#a8a399'), '#6f8f4a', 0.8, 0.6), stein);
      s.scale.y = 0.75;
      const x = q.x + Math.cos(w) * 1.3, z = q.z + Math.sin(w) * 1.3;
      s.position.set(x, Math.max(hoehe(x, z), qy + 0.2) + 0.05, z);
      s.castShadow = s.receiveShadow = true;
      this.scene.add(s);
    }
    // Wasserspiegel der Quelle: eine runde Scheibe, die von der Mitte nach aussen strömt
    const scheibe = new THREE.CircleGeometry(1.15, 20);
    const sp = scheibe.attributes.position, suv = scheibe.attributes.uv;
    for (let i = 0; i < sp.count; i++) {
      const rad = Math.hypot(sp.getX(i), sp.getY(i)) / 1.15;
      suv.setXY(i, 0.5 + 0.5 * rad, Math.atan2(sp.getY(i), sp.getX(i)) * 0.03);
    }
    this.quellWasser = new THREE.Mesh(scheibe.rotateX(-Math.PI / 2), this.bachMaterial(1));
    this.quellWasser.position.set(q.x, qy + 0.3, q.z);
    this.quellWasser.renderOrder = -1;
    this.quellWasser.scale.setScalar(0.001);
    this.scene.add(this.quellWasser);
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 1), wachMaterial({ farbe: '#c9eef2', immer: 1, leuchten: 1.2 }));
      p.position.set(q.x + (i - 2) * 0.2, qy + 0.3, q.z + ((i * 7) % 3) * 0.2 - 0.2);
      p.visible = false;
      this.scene.add(p);
      this.perlen.push(p);
    }

    // Laternen: Pfosten mit Ausleger, daran ein Kästchen aus Papier
    const gestell = verbinde([
      verlauf(new THREE.CylinderGeometry(0.045, 0.075, 2.15, 6).translate(0, 1.075, 0), '#3a322c', '#5c4c40'),
      faerbe(new THREE.BoxGeometry(0.56, 0.045, 0.045).translate(0.2, 2.06, 0), '#4a3e35'),
      faerbe(new THREE.ConeGeometry(0.2, 0.13, 4).rotateY(Math.PI / 4).translate(0.4, 1.94, 0), '#3a322c'),
      faerbe(new THREE.BoxGeometry(0.21, 0.03, 0.21).translate(0.4, 1.6, 0), '#3a322c'),
      faerbe(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 3).translate(0.4, 2.02, 0), '#3a322c'),
    ]);
    const dunkel = wachMaterial({ vertexColors: true });
    LATERNEN_ORTE.forEach(([x, z], i) => {
      const g = new THREE.Group(), rot = i * 1.9 + 0.6;
      const papier = wachMaterial({ farbe: '#ffd9a0' });
      const kasten = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.26, 0.17), papier);
      kasten.position.set(0.4, 1.76, 0);
      g.add(new THREE.Mesh(gestell, dunkel), kasten);
      g.rotation.y = rot;
      this.stelle(g, x, z, -0.05);
      kasten.castShadow = false;
      const lx = x + Math.cos(rot) * 0.4, lz = z - Math.sin(rot) * 0.4, ly = hoehe(x, z) + 1.71;
      const schein = this.glanz('#ffb055', 3.4, 1.3);
      schein.position.set(lx, ly, lz);
      this.scene.add(schein);
      u.uLichter.value[1 + i].set(lx, ly, lz, 7.5);
      this.laternen.push({ mat: papier, glanz: schein });
    });

    // Schwebende Lichter markieren, was noch schläft
    for (const w of WECKBAR) {
      const s = this.glanz('#fff0cc', 1.6, 1.5);
      s.material.opacity = 0.8;
      s.position.set(w.x, hoehe(w.x, w.z) + 1.7, w.z);
      if (w.id === 'faehre') s.position.set(BOOT_ORT[0], WASSER_Y + 2.4, BOOT_ORT[1]);
      if (w.id === 'baum') s.position.set(-19.4, hoehe(-19.4, -22.2) + 2.0, -22.2);
      if (w.id === 'bruecke') s.position.set(BR.x, Math.max(BR.yA, BR.yB) + 1.6, BR.z);
      this.scene.add(s);
      this.marken.push({ id: w.id, sprite: s });
    }
  }

  private baueBruecke(): void {
    const yM = (BR.yA + BR.yB) / 2;
    const y = (s: number) => brueckeY(s) - yM;
    const teile: THREE.BufferGeometry[] = [];
    const n = Math.floor(BR.L / 0.36);
    for (let i = -n; i <= n; i++) {
      const s = i * 0.36, steigung = (brueckeY(s + 0.05) - brueckeY(s - 0.05)) / 0.1;
      const g = new THREE.BoxGeometry(1.84 + (hash2(i, 3) - 0.5) * 0.1, 0.07, 0.325);
      g.rotateX(-Math.atan(steigung)).translate(0, y(s) - 0.035, s);
      teile.push(faerbe(g, F('#a9855c').multiplyScalar(0.82 + hash2(i, 7) * 0.32)));
    }
    for (const seite of [-1, 1]) {
      const bogen = (hoch: number, x: number) =>
        new THREE.CatmullRomCurve3(
          Array.from({ length: 13 }, (_, k) => {
            const s = ((k / 12) * 2 - 1) * (BR.L + 0.12);
            return new THREE.Vector3(x * seite, y(s) + hoch, s);
          }),
        );
      teile.push(faerbe(new THREE.TubeGeometry(bogen(-0.14, 0.8), 24, 0.075, 5), '#6a533d'));
      teile.push(faerbe(new THREE.TubeGeometry(bogen(0.84, BR.breit), 24, 0.042, 6), '#8f7050'));
      for (let k = -3; k <= 3; k++) {
        const s = (k / 3) * (BR.L - 0.05);
        teile.push(verlauf(new THREE.CylinderGeometry(0.045, 0.055, 1.05, 6).translate(BR.breit * seite, y(s) + 0.36, s), '#5f4a37', '#86694b'));
      }
    }
    const mesh = new THREE.Mesh(verbinde(teile), wachMaterial({ vertexColors: true }));
    mesh.castShadow = mesh.receiveShadow = true;
    this.bruecke.add(mesh);
    this.bruecke.position.set(BR.x, yM, BR.z);
    this.bruecke.rotation.y = Math.atan2(BR.qx, BR.qz);
    this.bruecke.scale.setScalar(0.001);
    this.scene.add(this.bruecke);
    this.klickbar.push(this.bruecke);
  }

  private baueSteg(): void {
    const teile: THREE.BufferGeometry[] = [];
    const mx = (STEG.x0 + STEG.x1) / 2, breit = STEG.x1 - STEG.x0;
    let i = 0;
    for (let z = STEG.z1 - 0.17; z > STEG.z0 + 0.1; z -= 0.375, i++) {
      const g = new THREE.BoxGeometry(breit + (hash2(i, 1) - 0.5) * 0.14, 0.07, 0.335);
      g.rotateY((hash2(i, 2) - 0.5) * 0.05).translate(mx + (hash2(i, 4) - 0.5) * 0.06, STEG.y - 0.035, z);
      teile.push(faerbe(g, F('#9a7b5a').multiplyScalar(0.8 + hash2(i, 3) * 0.36)));
    }
    for (const x of [STEG.x0 + 0.22, STEG.x1 - 0.22]) {
      teile.push(faerbe(new THREE.BoxGeometry(0.12, 0.14, STEG.z1 - STEG.z0).translate(x, STEG.y - 0.14, (STEG.z0 + STEG.z1) / 2), '#5f4a37'));
    }
    [-34.4, -36.5, -38.6, -40.75].forEach((z, k) => {
      for (const x of [STEG.x0 + 0.02, STEG.x1 - 0.02]) {
        // Die Pfähle am Ende ragen über den Steg hinaus: Dort wird die Fähre festgemacht
        const oben = STEG.y + (k === 3 ? 0.55 : k === 2 && x > mx ? 0.5 : 0.04);
        teile.push(verlauf(new THREE.CylinderGeometry(0.085, 0.1, oben + 2.6, 7).translate(x, (oben - 2.6) / 2, z), '#3d3128', '#7d654c'));
      }
    });
    const steg = new THREE.Mesh(verbinde(teile), wachMaterial({ vertexColors: true }));
    steg.castShadow = steg.receiveShadow = true;
    this.scene.add(steg);
    this.klickbar.push(steg);

    this.boot = baueBoot(this.schein);
    this.boot.gruppe.position.set(BOOT_ORT[0], WASSER_Y, BOOT_ORT[1]);
    this.scene.add(this.boot.gruppe);

    this.faehrfrau = baueFaehrfrau();
    this.faehrfrau.gruppe.position.set(FRAU_ORT[0], hoehe(FRAU_ORT[0], FRAU_ORT[1]), FRAU_ORT[1]);
    this.faehrfrau.gruppe.rotation.y = Math.PI * 0.82;
    this.scene.add(this.faehrfrau.gruppe);
  }

  private baueFerne(): void {
    const r = this.rnd;

    // Das andere Ufer: der Flüsterwald
    const ufer = new THREE.PlaneGeometry(900, 230, 72, 18).rotateX(-Math.PI / 2).translate(0, 0, -236);
    const up = ufer.attributes.position, farben = new Float32Array(up.count * 3), c = this.farbe;
    const wald = F('#22392b'), waldHell = F('#35553a');
    for (let i = 0; i < up.count; i++) {
      const x = up.getX(i), z = up.getZ(i), h = fernUfer(x, z);
      up.setY(i, h);
      c.copy(wald).lerp(waldHell, rausch(x * 0.05, z * 0.05));
      c.lerp(SAND, 1 - glatt(WASSER_Y + 0.1, WASSER_Y + 0.9, h));
      c.lerp(SEEGRUND, 1 - glatt(WASSER_Y - 0.8, WASSER_Y, h));
      farben.set([c.r, c.g, c.b], i * 3);
    }
    ufer.setAttribute('color', new THREE.BufferAttribute(farben, 3));
    ufer.computeVertexNormals();
    this.scene.add(new THREE.Mesh(ufer, wachMaterial({ vertexColors: true, immer: 1, nebel: 0.7 })));

    // Viele Bäume, zur Mitte hin dichter, weil man dorthin schaut. Die vordersten stehen dicht am Wasser.
    const fernWald = wachMaterial({ vertexColors: true, kantig: true, immer: 1, nebel: 0.7 });
    [nadelbaum(3, 0.9), nadelbaum(4, 0.7)].forEach((geo) => {
      this.setze(geo, fernWald, this.sammle(this.mobil ? 300 : 620, () => {
        const u = r() * 2 - 1, x = u * Math.sqrt(Math.abs(u)) * 260, z = -126.5 - r() * r() * 78;
        const t = 0.6 + r() * 0.45, tief = glatt(-127, -175, z);
        return { x, y: fernUfer(x, z) - 0.3, z, s: 1.5 + r() * 1.1 + tief * 0.8, sy: 1.7 + r() * 1.5 + tief * 1.2, rot: r() * 6.28, farbe: new THREE.Color(t, t, t * (0.9 + r() * 0.2)) };
      })).receiveShadow = false;
    });

    // Berge rund um das Tal. Der höchste im Norden ist der Gipfel, das ferne Ziel der Reise.
    const berg = (x: number, z: number, breit: number, hoch: number, saat: number, gipfel: boolean) => {
      const roh = new THREE.ConeGeometry(breit, hoch, 12, 8);
      const p = roh.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = p.getY(i) / hoch + 0.5, w = Math.atan2(p.getX(i), p.getZ(i));
        const f = 1 + (1 - t) * (0.2 * Math.sin(w * 3 + saat) + 0.12 * Math.sin(w * 7 + saat * 2.3)) + 0.06 * Math.sin(w * 5 + t * 9);
        p.setX(i, p.getX(i) * f);
        p.setZ(i, p.getZ(i) * f);
      }
      const g = zittere(roh.toNonIndexed(), breit * 0.045, saat);
      const gp = g.attributes.position, gf = new Float32Array(gp.count * 3);
      const fuss = F('#3d5547'), stein = F('#667089'), schnee = F('#f6f1e8');
      for (let i = 0; i < gp.count; i++) {
        const t = gp.getY(i) / hoch + 0.5, n = hash2(Math.round(gp.getX(i)) * 0.37 + saat, Math.round(gp.getZ(i)) * 0.37);
        c.copy(fuss).lerp(stein, glatt(0.12, 0.34, t + (n - 0.5) * 0.12));
        c.lerp(schnee, glatt(0.5, 0.66, t + (n - 0.5) * 0.2));
        gf.set([c.r, c.g, c.b], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(gf, 3));
      const m = new THREE.Mesh(g, wachMaterial({ vertexColors: true, kantig: true, immer: 1, nebel: gipfel ? 0.42 : 0.62, nebelSchlaf: gipfel ? 0.2 : 1 }));
      m.position.set(x, hoch / 2 - 8, z);
      this.scene.add(m);
      if (gipfel) {
        this.gipfelGlanz = this.glanz('#ffdc9c', 150, 1.2);
        this.gipfelGlanz.position.set(x, hoch - 14, z + 4);
        this.scene.add(this.gipfelGlanz);
      }
    };
    const berge: [number, number, number, number][] = [
      [26, -430, 165, 200], [-170, -350, 150, 150], [215, -360, 160, 165], [-300, -250, 150, 150], [330, -230, 150, 160],
      [-350, -80, 160, 185], [360, -60, 160, 195], [-340, 100, 150, 180], [345, 120, 150, 175],
      [-230, 260, 160, 180], [240, 270, 155, 170], [-70, 340, 160, 185], [90, 345, 160, 190],
    ];
    berge.forEach(([x, z, b, h], i) => berg(x, z, b, h, i * 3.7 + 1, i === 0));
  }

  private punkte(anzahl: number, fn: () => [number, number, number], farbe: THREE.Color, groesse: number, weite = 1.6): THREE.Points {
    const p = new Float32Array(anzahl * 3), ph = new Float32Array(anzahl);
    for (let i = 0; i < anzahl; i++) {
      p.set(fn(), i * 3);
      ph[i] = this.rnd() * 6.28;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uZeit: u.uZeit, uAlpha: { value: 0 }, uFarbe: { value: farbe }, uGroesse: { value: groesse }, uWeite: { value: weite }, uTex: { value: this.schein } },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        uniform float uZeit; uniform float uGroesse; uniform float uWeite;
        varying float vBlink;
        void main() {
          vec3 p = position;
          p.x += sin(uZeit * 0.21 + aPhase) * uWeite;
          p.y += sin(uZeit * 0.33 + aPhase * 1.7) * 0.6;
          p.z += cos(uZeit * 0.17 + aPhase * 2.3) * uWeite;
          vBlink = 0.55 + 0.45 * sin(uZeit * 1.4 + aPhase * 5.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = uGroesse * (0.6 + 0.6 * fract(aPhase)) * 420.0 / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTex; uniform vec3 uFarbe; uniform float uAlpha;
        varying float vBlink;
        void main() {
          float a = texture2D(uTex, gl_PointCoord).a * uAlpha * vBlink;
          gl_FragColor = vec4(uFarbe * a, a);
          ${AUSGABE}
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    this.scene.add(pts);
    return pts;
  }

  private baueLuft(): void {
    const r = this.rnd;
    this.staub = this.punkte(this.mobil ? 180 : 360, () => {
      const x = (r() * 2 - 1) * 30, z = -36 + r() * 76;
      return [x, hoehe(x, z) + 0.4 + r() * 4.5, z];
    }, new THREE.Color(1.0, 0.9, 0.7), 0.075);
    this.gluehen = this.punkte(90, () => {
      const w = r() * 6.28, d = r() * 11;
      const x = 16 + Math.cos(w) * d, z = -10 + Math.sin(w) * d;
      return [x, hoehe(x, z) + 0.5 + r() * 3.2, z];
    }, new THREE.Color(1.6, 2.2, 0.7), 0.12);
    // Goldener Staub unter dem alten Baum
    this.goldstaub = this.punkte(70, () => {
      const w = r() * 6.28, d = Math.sqrt(r()) * 6;
      const x = -17 + Math.cos(w) * d, z = -24 + Math.sin(w) * d;
      return [x, hoehe(x, z) + 0.6 + r() * 5, z];
    }, new THREE.Color(2.4, 1.7, 0.6), 0.1, 0.8);

    // Nebelschwaden
    const n = this.mobil ? 24 : 40;
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.schein, transparent: true, opacity: 0.3, depthWrite: false }));
      const x = (r() * 2 - 1) * 34, z = -40 + r() * 80;
      const g = 14 + r() * 16;
      s.scale.set(g, g * 0.45, 1);
      s.position.set(x, hoehe(x, z) + 1.4 + r() * 2.4, z);
      this.scene.add(s);
      this.schwaden.push({ s, x, z, v: 0.15 + r() * 0.3, g: 0.1 + r() * 0.14 });
    }

    // Vögel über dem Hain
    // Jeder Flügel hat einen Knick wie bei einer Möwe, der Rumpf ist ein schmaler Keil. Flugrichtung ist -z.
    const fluegel = new THREE.BufferGeometry();
    fluegel.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, -0.1, 0, 0, 0.09, 0.3, 0.07, -0.02,
      0, 0, 0.09, 0.3, 0.07, 0.07, 0.3, 0.07, -0.02,
      0.3, 0.07, -0.02, 0.3, 0.07, 0.07, 0.62, 0, 0.1,
    ], 3));
    fluegel.computeVertexNormals();
    const rumpf = new THREE.BufferGeometry();
    rumpf.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0.02, -0.2, -0.045, 0, 0, 0.045, 0, 0,
      -0.045, 0, 0, 0, 0.01, 0.24, 0.045, 0, 0,
      -0.045, 0, 0, 0.045, 0, 0, 0, -0.04, 0.02,
    ], 3));
    rumpf.computeVertexNormals();
    const vm = wachMaterial({ farbe: '#f4f1ea', immer: 1, side: THREE.DoubleSide, normalOben: true });
    const vmRumpf = wachMaterial({ farbe: '#cfd3da', immer: 1, side: THREE.DoubleSide, normalOben: true });
    for (let i = 0; i < 7; i++) {
      const g = new THREE.Group();
      const l = new THREE.Mesh(fluegel, vm), re = new THREE.Mesh(fluegel, vm);
      re.scale.x = -1;
      g.add(l, re, new THREE.Mesh(rumpf, vmRumpf));
      g.visible = false;
      this.scene.add(g);
      this.voegel.push({ g, r: 6 + r() * 8, h: 8 + r() * 5, p: r() * 6.28, v: 0.25 + r() * 0.2 });
    }

    // Falter über der Blumenwiese
    const falterFluegel = new THREE.BufferGeometry();
    falterFluegel.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.05, 0, 0, -0.06, 0.13, 0, 0.09, 0, 0, -0.06, 0.1, 0, -0.1, 0.13, 0, 0.09], 3));
    falterFluegel.computeVertexNormals();
    const falterFarben = ['#ffd45e', '#ffffff', '#ff9ab0', '#a8d8ff'];
    for (let i = 0; i < (this.mobil ? 8 : 14); i++) {
      const g = new THREE.Group();
      const fm = wachMaterial({ farbe: falterFarben[i % 4], immer: 1, side: THREE.DoubleSide, normalOben: true, leuchten: 0.25 });
      const l = new THREE.Mesh(falterFluegel, fm), re = new THREE.Mesh(falterFluegel, fm);
      re.scale.x = -1;
      g.add(l, re);
      g.visible = false;
      this.scene.add(g);
      const w = r() * 6.28, d = Math.sqrt(r()) * 12;
      this.falter.push({ g, x: 6 + Math.cos(w) * d, z: 8 + Math.sin(w) * d, p: r() * 6.28, v: 0.5 + r() * 0.5 });
    }
  }

  private baueZeiger(): void {
    const ring = new THREE.RingGeometry(0.972, 1, 96).rotateX(-Math.PI / 2);
    this.atemRing = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.25, 0.7), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false }));
    this.atemRing.renderOrder = 20;
    this.scene.add(this.atemRing);
    this.zielRing = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.36, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3d0', transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
    this.zielRing.renderOrder = 19;
    this.scene.add(this.zielRing);
  }

  // ---------- Zustand ----------

  setzeGeweckt(id: string, sofort = false): void {
    const i = WECKBAR.findIndex((w) => w.id === id);
    if (i < 0) return;
    this.wachZiel[id] = 1;
    this.fleckZiel[i][1] = 1;
    if (sofort) {
      this.wach[id] = 1;
      u.uFlecken.value[i].w = 1;
    }
  }

  setzeOrt(i: number, radius: number, staerke: number, sofort = false): void {
    const k = WECKBAR.length + i;
    this.fleckZiel[k] = [radius, staerke];
    if (sofort) {
      u.uFlecken.value[k].z = radius;
      u.uFlecken.value[k].w = staerke;
    }
  }

  setzeGlobal(wert: number, sofort = false): void {
    this.globalZiel = wert;
    if (sofort) u.uGlobal.value = wert;
  }

  /** Der Funke der Wanderfigur erhellt seine Umgebung. */
  setzeFunke(ort: THREE.Vector3, radius: number, kraft: number): void {
    u.uLichter.value[0].set(ort.x, ort.y, ort.z, radius);
    u.uLichtFarben.value[0].setRGB(1.0 * kraft, 0.72 * kraft, 0.38 * kraft);
  }

  takt(dt: number, zeit: number, kamera: THREE.Camera): void {
    u.uZeit.value = zeit;
    const k = 1 - Math.exp(-dt * 0.55);
    u.uGlobal.value += (this.globalZiel - u.uGlobal.value) * k * 0.6;
    const g = u.uGlobal.value;
    u.uFlecken.value.forEach((s, i) => {
      s.z += (this.fleckZiel[i][0] - s.z) * k;
      s.w += (this.fleckZiel[i][1] - s.w) * k;
    });
    for (const id in this.wach) this.wach[id] += (this.wachZiel[id] - this.wach[id]) * k;

    // Stimmung: Nebel, Sonne und Himmelslicht
    u.uNebelFarbe.value.copy(NEBEL_SCHLAF).lerp(NEBEL_WACH, g);
    u.uNebelSonne.value.copy(DUNST_SCHLAF).lerp(DUNST_WACH, g);
    u.uNebelDichte.value = misch(0.034, 0.0085, g);
    this.sonne.color.copy(SONNE_SCHLAF).lerp(SONNE_WACH, g);
    this.sonne.intensity = misch(0.75, 3.6, g);
    this.sonne.shadow.intensity = misch(0.45, 0.94, g);
    this.himmelLicht.color.copy(HIMMEL_SCHLAF).lerp(HIMMEL_WACH, g);
    this.himmelLicht.groundColor.copy(BODEN_SCHLAF).lerp(BODEN_WACH, g);
    this.himmelLicht.intensity = misch(2.3, 1.75, g);
    this.gegenLicht.color.copy(GEGEN_SCHLAF).lerp(GEGEN_WACH, g);
    this.gegenLicht.intensity = misch(0.45, 0.65, g);
    this.himmel.position.copy(kamera.position);

    const w = this.wach;
    const weich = (x: number) => x * x * (3 - 2 * x);

    // Quelle und Bach
    this.quellWasser.scale.setScalar(Math.max(0.001, weich(w.quelle)));
    const qy = this.quellWasser.position.y;
    this.perlen.forEach((p, i) => {
      p.visible = w.quelle > 0.3;
      const t = (zeit * 0.9 + i * 0.23) % 1;
      p.position.y = qy + Math.sin(t * Math.PI) * 0.5;
      p.scale.setScalar(0.6 + 0.6 * Math.sin(t * Math.PI));
    });
    this.bachMat.uniforms.uFortschritt.value = w.bach * 1.03;

    // Wiese, Baum, Brücke
    for (const m of this.wiesenMat) eigen(m).uWachsen.value = Math.max(0.001, weich(w.wiese));
    this.krone.scale.setScalar(Math.max(0.001, weich(w.baum)) * (1 + Math.sin(zeit * 0.6) * 0.012));
    const b = weich(Math.min(1, w.bruecke * 1.4));
    this.bruecke.scale.set(Math.max(0.001, b), Math.max(0.001, b), 1);

    // Laternen
    this.laternen.forEach((l, i) => {
      const a = glatt(i * 0.12, i * 0.12 + 0.4, w.laternen);
      const flackern = 1 + Math.sin(zeit * 3.1 + i * 1.7) * 0.05 + Math.sin(zeit * 7.3 + i * 4.1) * 0.025;
      const e = eigen(l.mat);
      e.uImmer.value = a;
      e.uLeuchten.value = a * 4.5 * flackern;
      l.glanz.material.opacity = a * 0.5 * flackern;
      u.uLichtFarben.value[1 + i].setRGB(1.35 * a * flackern, 0.78 * a * flackern, 0.32 * a * flackern);
    });
    const boot = this.boot, be = eigen(boot.lampe);
    be.uImmer.value = w.faehre;
    be.uLeuchten.value = w.faehre * 4.5;
    boot.schein.material.opacity = w.faehre * 0.55;
    const bl = boot.gruppe.position;
    u.uLichter.value[7].set(bl.x + boot.lampenOrt.x, bl.y + boot.lampenOrt.y, bl.z + boot.lampenOrt.z, 8);
    u.uLichtFarben.value[7].setRGB(1.35 * w.faehre, 0.78 * w.faehre, 0.32 * w.faehre);

    // Luft
    (this.staub.material as THREE.ShaderMaterial).uniforms.uAlpha.value = 0.25 + 0.5 * g;
    (this.gluehen.material as THREE.ShaderMaterial).uniforms.uAlpha.value = w.hain * 0.95;
    (this.goldstaub.material as THREE.ShaderMaterial).uniforms.uAlpha.value = w.baum * 0.8;
    for (const s of this.schwaden) {
      s.s.position.x = s.x + Math.sin(zeit * 0.05 * s.v * 6 + s.z) * 5;
      const a = this.wachAn(s.s.position.x, s.z);
      s.s.material.opacity = s.g * (1 - a) * (1 - g * 0.7);
      s.s.material.color.copy(u.uNebelFarbe.value).multiplyScalar(1.15);
    }
    this.voegel.forEach((v, i) => {
      v.g.visible = w.hain > 0.5;
      const a = zeit * v.v + v.p;
      v.g.position.set(16 + Math.cos(a) * v.r, hoehe(16, -10) + v.h + Math.sin(a * 2.3) * 0.8, -10 + Math.sin(a) * v.r);
      v.g.rotation.y = -a - Math.PI;
      const schlag = Math.sin(zeit * 7 + i) * 0.6;
      v.g.children[0].rotation.z = schlag;
      v.g.children[1].rotation.z = -schlag;
    });
    this.falter.forEach((f, i) => {
      f.g.visible = w.wiese > 0.6;
      if (!f.g.visible) return;
      const a = zeit * f.v * 0.35 + f.p;
      const x = f.x + Math.sin(a) * 2.2 + Math.sin(a * 2.7) * 0.7, z = f.z + Math.cos(a * 0.8) * 2.2 + Math.cos(a * 3.1) * 0.6;
      f.g.position.set(x, hoehe(x, z) + 0.7 + Math.sin(a * 4.3) * 0.25 + Math.sin(zeit * 9 + i) * 0.04, z);
      f.g.rotation.y = Math.atan2(Math.cos(a) * 2.2, -Math.sin(a * 0.8) * 1.76) + Math.PI / 2;
      const schlag = 0.5 + Math.sin(zeit * 17 * f.v + i * 2) * 0.75;
      f.g.children[0].rotation.z = schlag;
      f.g.children[1].rotation.z = -schlag;
    });

    // Marken und Lichtsäulen
    for (const m of this.marken) {
      const a = 1 - glatt(0, 0.3, this.wachZiel[m.id] ? Math.max(w[m.id], 0.31) : 0);
      m.sprite.visible = a > 0.01;
      m.sprite.material.opacity = a * (0.6 + 0.3 * Math.sin(zeit * 2 + m.sprite.position.x));
      m.sprite.scale.setScalar(1.5 + Math.sin(zeit * 1.3 + m.sprite.position.z) * 0.25);
    }
    this.ortSaeulen.forEach((s, i) => (s.material.opacity = 0.26 + 0.1 * Math.sin(zeit * 0.8 + i * 2)));
    this.gipfelGlanz.material.opacity = 0.12 + 0.5 * g;

    // Wachsende Atemblumen
    for (let i = this.wachsend.length - 1; i >= 0; i--) {
      const f = this.wachsend[i];
      f.t = Math.min(1, f.t + dt / 3.5);
      const e = 1 - Math.pow(1 - f.t, 3);
      this.setzeBlume(f.i, f.x, f.z, Math.max(0.001, f.s * e), f.r);
      if (f.t >= 1) this.wachsend.splice(i, 1);
    }
  }
}
