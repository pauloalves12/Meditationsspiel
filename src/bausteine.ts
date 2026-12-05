// Bausteine, die alle Landschaften teilen: Linien und Abstände, Farben, die Schattierungen
// für Himmel, See und Bach, der Boden mit Wegen sowie Bäume, Felsen, Gras und Blumen.

import * as THREE from 'three';
import { KOPF, AUSGABE, type Zusatz } from './material';
import { zufall, misch, hash2, faerbe, verlauf, decke, zittere, verbinde } from './geo';

/** Alle Gewässer liegen auf derselben Höhe. */
export const WASSER_Y = -0.5;

/** Zahl als GLSL-Kommazahl */
export const zahl = (x: number): string => (Number.isInteger(x) ? x.toFixed(1) : String(x));

// ---------- Linien ----------

/** Weiche Kurve durch die Punkte, als dichte Folge kurzer Strecken. */
export function kurve(p: number[][], teile: number): number[][] {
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

export function abstandLinie(x: number, z: number, p: number[][]): number {
  let best = Infinity;
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i][0], az = p[i][1], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) best = d;
  }
  return best;
}

export const weichMax = (a: number, b: number, k: number): number => 0.5 * (a + b + Math.sqrt((a - b) * (a - b) + k * k));

/** Ort auf einem Weg aus Strecken, t von 0 bis 1 nach der Länge gemessen. */
export function aufStrecke(weg: number[][], t: number): { x: number; z: number; dreh: number } {
  const laengen = weg.slice(1).map((p, i) => Math.hypot(p[0] - weg[i][0], p[1] - weg[i][1]));
  let rest = Math.min(1, Math.max(0, t)) * laengen.reduce((a, b) => a + b, 0);
  for (let i = 0; i < laengen.length; i++) {
    if (rest <= laengen[i] || i === laengen.length - 1) {
      const a = weg[i], b = weg[i + 1], k = laengen[i] > 1e-6 ? Math.min(1, rest / laengen[i]) : 1;
      return { x: misch(a[0], b[0], k), z: misch(a[1], b[1], k), dreh: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    }
    rest -= laengen[i];
  }
  return { x: weg[0][0], z: weg[0][1], dreh: 0 };
}

/** Länge eines Wegs aus Strecken */
export const laenge = (weg: number[][]): number => weg.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - weg[i][0], p[1] - weg[i][1]), 0);

/** Wo auf einem Weg (in Metern) ein Punkt liegt, und wie weit er seitlich davon ist */
export function aufWegLage(weg: number[][], x: number, z: number): { s: number; d: number } {
  let best = Infinity, bs = 0, s = 0;
  for (let i = 0; i < weg.length - 1; i++) {
    const ax = weg[i][0], az = weg[i][1], dx = weg[i + 1][0] - ax, dz = weg[i + 1][1] - az, l = Math.hypot(dx, dz);
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (l * l)));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) {
      best = d;
      bs = s + t * l;
    }
    s += l;
  }
  return { s: bs, d: best };
}

// ---------- Farben ----------

export const F = (hex: string) => new THREE.Color(hex);
export const glsl = (hex: string): string => {
  const c = F(hex);
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
};
export const WEISS = new THREE.Color(1, 1, 1);

// ---------- Schattierungen ----------

/** Was dicht vor der Kamera steht (Stämme, Zweige), löst sich in ein feines Raster auf, damit es den Blick nicht verstellt. */
export const NAH_AUS: Zusatz = {
  name: 'nahaus',
  kopf: '',
  farbe: /* glsl */ `
  float nahA = smoothstep(1.3, 3.4, distance(vWelt, cameraPosition));
  if (nahA < 0.999 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > nahA) discard;
`,
  uniforms: {},
};

export interface BodenOpt {
  /** eindeutiger Name, damit die Schattierung nur einmal übersetzt wird */
  name: string;
  /** Ecke und Grösse der Karte in der Welt */
  von: [number, number];
  groesse: [number, number];
  bett: string;
  wegRand: string;
  weg: string;
  kiesel: string;
  /** weitere Farbe für den Boden, nach Weg und Bett (GLSL, kennt weg, bett, rGrob, rFein) */
  extra?: string;
}

/** Der Boden bekommt Wege und ein Bachbett. Deren Lage steht in einer kleinen Karte: rot der Abstand zum Weg, grün zum Bach. */
export const bodenZusatz = (karte: THREE.Texture, o: BodenOpt): Zusatz => ({
  name: o.name,
  uniforms: { uKarte: { value: karte } },
  kopf: /* glsl */ `uniform sampler2D uKarte;`,
  farbe: /* glsl */ `
    vec4 karte = texture2D(uKarte, (vWelt.xz - vec2(${zahl(o.von[0])}, ${zahl(o.von[1])})) / vec2(${zahl(o.groesse[0])}, ${zahl(o.groesse[1])}));
    float rGrob = fbm(vWelt.xz * 0.9);
    float rFein = weich(vWelt.xz * 5.0);
    float wegD = karte.r * 4.0 + (rGrob - 0.5) * 0.9 + (rFein - 0.5) * 0.25;
    float bachD = karte.g * 4.0 + (rGrob - 0.5) * 0.6;
    float bett = 1.0 - smoothstep(0.75, 1.5, bachD);
    if (bett > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, ${glsl(o.bett)} * (0.75 + 0.5 * weich(vWelt.xz * 7.0)), bett * 0.92);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${glsl(o.wegRand)}, (1.0 - smoothstep(0.85, 1.75, wegD)) * 0.5);
    float weg = 1.0 - smoothstep(0.68, 1.0, wegD);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${glsl(o.weg)} * (0.84 + 0.3 * rFein), weg);
    if (max(weg, bett) > 0.0) {
      float kiesel = smoothstep(0.74, 0.82, weich(vWelt.xz * 12.0)) * max(weg, bett);
      diffuseColor.rgb = mix(diffuseColor.rgb, ${glsl(o.kiesel)}, kiesel * 0.55);
    }
    ${o.extra ?? ''}
  `,
});

/** Karte mit dem Abstand zu Weg (rot) und Bach (grün), damit deren Ränder scharf bleiben. Abstände bis 4 Meter. */
export function abstandKarte(von: [number, number], groesse: [number, number], weg: (x: number, z: number) => number, bach: (x: number, z: number) => number, k = 256): THREE.DataTexture {
  const daten = new Uint8Array(k * k * 4);
  for (let j = 0; j < k; j++) {
    for (let i = 0; i < k; i++) {
      const x = von[0] + ((i + 0.5) / k) * groesse[0], z = von[1] + ((j + 0.5) / k) * groesse[1], a = (j * k + i) * 4;
      daten[a] = Math.min(255, (weg(x, z) / 4) * 255);
      daten[a + 1] = Math.min(255, (bach(x, z) / 4) * 255);
      daten[a + 3] = 255;
    }
  }
  const karte = new THREE.DataTexture(daten, k, k, THREE.RGBAFormat);
  karte.magFilter = karte.minFilter = THREE.LinearFilter;
  karte.needsUpdate = true;
  return karte;
}

export const HIMMEL_FS = /* glsl */ `
uniform float uZeit;
uniform vec3 uRosa;
uniform float uRosaKraft;
uniform vec2 uWolkenOrt;
uniform float uLuecke;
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
  vec2 p = r.xz / (hy + 0.14) * 0.9 + vec2(uZeit * 0.004, uZeit * 0.0015) + uWolkenOrt;
  // leicht verbogen, damit die Bänke nicht gleichförmig wirken
  p += 0.45 * vec2(weichRausch(p * 0.6 + 3.1).x, weichRausch(p * 0.6 - 7.7).x);
  float n = 0.5 + 1.05 * wolkig(p * 1.1);
  float decke = mix(smoothstep(0.22, 0.62, n), smoothstep(0.54, 0.8, n), uGlobal);
  decke *= smoothstep(0.015, 0.16, r.y);
  // Wo eine Landschaft das möchte, reisst die Decke um die Sonne herum auf
  decke *= 1.0 - uLuecke * smoothstep(0.55, 0.9, s);
  float dick = smoothstep(0.45, 0.85, n);
  vec3 wolke = mix(vec3(0.27, 0.3, 0.36) * mix(1.15, 0.8, dick), vec3(1.0, 0.95, 0.9) * mix(1.15, 0.78, dick), uGlobal);
  wolke += vec3(1.0, 0.55, 0.25) * pow(s, 5.0) * 0.9 * uGlobal;
  wolke = mix(wolke, uNebelFarbe, (1.0 - smoothstep(0.0, 0.3, r.y)) * 0.7);
  c = mix(c, wolke, decke * mix(0.85, 0.9, uGlobal));
  // Wo eine Landschaft das möchte, liegt ein blasser Farbsaum über dem Horizont (am Spiegelsee rosa)
  c = mix(c, uRosa, uRosaKraft * uGlobal * (1.0 - smoothstep(0.0, 0.2, r.y)) * smoothstep(-0.05, 0.02, r.y));
  gl_FragColor = vec4(c, 1.0);
  ${AUSGABE}
}`;

export const WELT_VS = /* glsl */ `
varying vec3 vWelt;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWelt = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export interface SeeOpt {
  /** Ecke und Kantenlänge der Tiefenkarte */
  tiefeVon: [number, number];
  tiefeGroesse: number;
  /** Wo am anderen Ufer der Wald beginnt (z) und in welcher Richtung es liegt (-1 = Norden, 1 = Süden) */
  ufer: number;
  richtung: number;
  /** Wo auf der eigenen Seite der Wald beginnt (z), falls er sich auch dort spiegeln soll, und wie hoch er ist */
  gegenUfer?: number;
  gegenHoehe?: number;
}

/** Spiegelung des Waldes am eigenen Ufer, in der Gegenrichtung. Steht nur im Wasser, wenn gegenUfer gesetzt ist. */
const gegenSpiegel = (o: SeeOpt): string =>
  o.gegenUfer === undefined
    ? ''
    : /* glsl */ `
  float bis2 = (${zahl(o.gegenUfer)} - vWelt.z) * ${zahl(-o.richtung)} / max(${zahl(-o.richtung)} * r.z, 0.02);
  float quer2 = vWelt.x + r.x * bis2;
  float wipfel2 = ${zahl(o.gegenHoehe ?? 12)} * (0.75 + 0.35 * rausch(vec2(quer2 * 0.16, 11.0)) + 0.2 * rausch(vec2(quer2 * 0.7, 5.0)));
  float imWald2 = (1.0 - smoothstep(wipfel2 * 0.6, wipfel2, r.y * bis2)) * step(0.0, bis2) * smoothstep(0.0, 0.15, ${zahl(-o.richtung)} * r.z);
  if (imWald2 > imWald) {
    imWald = imWald2;
    bis = bis2;
  }`;

export const seeFS = (o: SeeOpt): string => /* glsl */ `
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
  float boden = texture2D(uTiefe, (p - vec2(${zahl(o.tiefeVon[0])}, ${zahl(o.tiefeVon[1])})) / ${zahl(o.tiefeGroesse)}).r * 6.0 - 3.0;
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
  float bis = (${zahl(o.ufer)} - vWelt.z) * ${zahl(o.richtung)} / max(${zahl(o.richtung)} * r.z, 0.02);
  float quer = vWelt.x + r.x * bis;
  float wipfel = 5.0 + 6.0 * rausch(vec2(quer * 0.22, 3.0)) + 3.5 * rausch(vec2(quer * 0.9, 7.0));
  float imWald = (1.0 - smoothstep(wipfel * 0.55, wipfel, r.y * bis)) * step(0.0, bis) * smoothstep(0.0, 0.15, ${zahl(o.richtung)} * r.z);${gegenSpiegel(o)}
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

export const BACH_FS = /* glsl */ `
uniform float uZeit;
uniform float uFortschritt;
uniform float uAnfang;
uniform float uMatt;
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
  // Im Schatten eines Hohlwegs (uMatt) spiegelt der Bach kaum Himmel
  c += himmelGrund(reflect(v, vec3(0.0, 1.0, 0.0))) * 0.25 * (1.0 - uMatt) * pow(1.0 - max(-v.y, 0.0), 3.0);
  c *= 1.0 - uMatt * 0.4;
  float spitze = 1.0 - smoothstep(uFortschritt - 0.025, uFortschritt, vUv.y);
  float ende = 1.0 - smoothstep(0.8, 0.91, vUv.y);
  // Ohne uAnfang (Nebeltal) beginnt der Bach sichtbar an der Quelle, sonst taucht er sanft auf
  float anfang = uAnfang > 0.0 ? smoothstep(0.0, uAnfang, vUv.y) : 1.0;
  gl_FragColor = vec4(nebel(c, vWelt, w, 1.0), 0.88 * smoothstep(0.0, 0.2, mitte) * spitze * ende * anfang);
  ${AUSGABE}
}`;

// ---------- Körper ----------

export function nadelbaum(saat: number, schlank: number): THREE.BufferGeometry {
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

export function laubbaum(saat: number): THREE.BufferGeometry {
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

export function fels(saat: number): THREE.BufferGeometry {
  const g = zittere(new THREE.IcosahedronGeometry(0.62, 1), 0.15, saat);
  g.scale(1, 0.72, 0.85);
  return decke(verlauf(g, '#625e59', '#a39e94'), '#6f8f4a', 0.72, 0.75);
}

/** Ein Büschel aus fünf gebogenen Halmen. */
export function grasbueschel(): THREE.BufferGeometry {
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
export function bluete(r: number, hoch: number): THREE.BufferGeometry {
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

export function stiel(hoch: number): THREE.BufferGeometry {
  const s = faerbe(new THREE.CylinderGeometry(0.011, 0.017, hoch, 4).translate(0, hoch / 2, 0), '#5f8f3e');
  const blatt = new THREE.BufferGeometry();
  blatt.setAttribute('position', new THREE.Float32BufferAttribute([0, hoch * 0.3, 0, 0.13, hoch * 0.5, 0.03, 0.03, hoch * 0.42, -0.05], 3));
  return verbinde([s, faerbe(blatt, '#6fa047')]);
}

export interface Platz {
  x: number;
  y: number;
  z: number;
  s: number;
  sy?: number;
  rot: number;
  neig?: number;
  farbe?: THREE.Color;
}
