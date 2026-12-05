// Gemeinsame Schattierung: Jede Oberfläche kennt einen schlafenden und einen erwachten
// Zustand. Dazu kommen Höhennebel, der zur Sonne hin wärmer wird, und kleine Lichter
// (der Funke der Wanderfigur, die Laternen), die ihre Umgebung erhellen.

import * as THREE from 'three';

export const ANZAHL_FLECKEN = 16; // weckbare Dinge und Orte der Stille einer Landschaft
export const ANZAHL_LICHTER = 8; // Funke, sechs kleine Lichter der Landschaft, Bootslaterne

/** Werte, die alle Materialien teilen. */
export const u = {
  uZeit: { value: 0 },
  uGlobal: { value: 0 },
  uFlecken: { value: Array.from({ length: ANZAHL_FLECKEN }, () => new THREE.Vector4(0, 0, 1, 0)) },
  uNebelFarbe: { value: new THREE.Color() },
  uNebelSonne: { value: new THREE.Color() },
  uNebelDichte: { value: 0.042 },
  uSonne: { value: new THREE.Vector3(0.42, 0.6, -0.68).normalize() },
  uLichter: { value: Array.from({ length: ANZAHL_LICHTER }, () => new THREE.Vector4(0, -99, 0, 1)) },
  uLichtFarben: { value: Array.from({ length: ANZAHL_LICHTER }, () => new THREE.Color(0, 0, 0)) },
  // Das Windfeld der Windebene. Andere Landschaften lassen es aus (uWindFeld.w = 0).
  /** Woher der Wind weht, als Richtung, in die er bläst */
  uWindRicht: { value: new THREE.Vector2(1, 0) },
  /** x = Grundkraft, y = Kraft der Böen, z = Sturm (hastiges Flattern), w = 1, wenn das Feld an ist */
  uWindFeld: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** Ruhe um die meditierende Figur: Ort (x, z), Halbmesser, Stärke. Die Böen teilen sich dort. */
  uStill: { value: new THREE.Vector4(0, 0, 1, 0) },
  /** Windschatten hinter einer Mauer quer zum Wind: x der Mauer, z von, z bis, Stärke */
  uSchutz: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** Ein Wolkenmeer, aus dem ferne Berge aufsteigen: x = seine Höhe, y = Stärke (0 = keins), z = wie hoch der Dunst daran hinaufreicht */
  uSaum: { value: new THREE.Vector3(0, 0, 1) },
};

/** Wie schnell die Böen über das Land wandern (Meter pro Sekunde) und wie weit sie auseinander liegen */
export const BOE_TEMPO = 6.5, BOE_ABSTAND = 52;

/**
 * Stärke der Böe an einem Ort, 0 bis etwa 1. Jede Böe ist eine Front, die mit dem Wind über das Land wandert:
 * Sie kommt schnell und klingt langsam ab. Dieselbe Rechnung steht in der Schattierung (boeAn).
 */
export function boeBei(x: number, z: number, zeit: number): number {
  const r = u.uWindRicht.value;
  const entlang = x * r.x + z * r.y, quer = -x * r.y + z * r.x;
  const f = (entlang - zeit * BOE_TEMPO) / BOE_ABSTAND + 0.1 * Math.sin(quer * 0.045 + 1.3) + 0.05 * Math.sin(quer * 0.11 - 0.7);
  const k = Math.floor(f), a = 1 - (f - k);
  const sm = (e0: number, e1: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  const form = sm(0, 0.07, a) * (1 - sm(0.07, 0.34, a));
  return form * (0.55 + 0.45 * (0.5 + 0.5 * Math.sin(k * 2.399))) * (0.7 + 0.3 * Math.sin(quer * 0.07 + k * 2.1));
}

export const RAUSCHEN = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}
float rausch(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec2 richtung(vec2 i) {
  float h = hash21(i) * 6.2831853;
  return vec2(cos(h), sin(h));
}
// Weiches Rauschen ohne sichtbares Raster, auch nicht im Gefälle. x = Wert (etwa -0.6 bis 0.6), yz = Gefälle
vec3 weichRausch(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec2 ga = richtung(i), gb = richtung(i + vec2(1.0, 0.0)), gc = richtung(i + vec2(0.0, 1.0)), gd = richtung(i + vec2(1.0, 1.0));
  float va = dot(ga, f), vb = dot(gb, f - vec2(1.0, 0.0)), vc = dot(gc, f - vec2(0.0, 1.0)), vd = dot(gd, f - vec2(1.0, 1.0));
  float k = va - vb - vc + vd;
  return vec3(
    va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k,
    ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (u.yx * k + vec2(vb, vc) - va));
}
// Wie rausch (Werte von 0 bis 1), aber ohne sichtbares Raster
float weich(vec2 p) {
  return clamp(0.5 + weichRausch(p).x, 0.0, 1.0);
}
// Mehrere Lagen davon, jede gedreht und feiner als die vorige. Ergebnis etwa -0.5 bis 0.5
float wolkig(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    s += a * weichRausch(p).x;
    p = mat2(1.616, 1.212, -1.212, 1.616) * p + 19.7;
    a *= 0.5;
  }
  return s;
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * weichRausch(p).x;
    p = mat2(1.616, 1.212, -1.212, 1.616) * p + 19.7;
    a *= 0.5;
  }
  return clamp(0.5 + 1.1 * s, 0.0, 1.0);
}
`;

export const WACH = /* glsl */ `
uniform vec4 uFlecken[${ANZAHL_FLECKEN}];
uniform float uGlobal;
float wachAn(vec2 p) {
  float w = uGlobal * uGlobal * 0.85;
  float wob = sin(p.x * 0.45) * cos(p.y * 0.38) * 1.6 + sin(p.x * 1.3 + p.y * 0.9) * 0.5;
  for (int i = 0; i < ${ANZAHL_FLECKEN}; i++) {
    vec4 s = uFlecken[i];
    float d = distance(p, s.xy) + wob;
    w = max(w, s.w * (1.0 - smoothstep(s.z * 0.5, s.z, d)));
  }
  return clamp(w, 0.0, 1.0);
}
vec3 schlafFarbe(vec3 c, float w) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  vec3 grau = mix(vec3(l), vec3(0.13, 0.165, 0.245), 0.5) * 0.92;
  return mix(grau, c, w);
}
`;

export const HIMMEL = /* glsl */ `
uniform vec3 uSonne;
uniform vec3 uNebelFarbe;
uniform vec3 uNebelSonne;
vec3 himmelGrund(vec3 r) {
  vec3 zenit = mix(vec3(0.115, 0.15, 0.225), vec3(0.06, 0.2, 0.56), uGlobal);
  vec3 c = mix(uNebelFarbe, zenit, smoothstep(0.0, 0.42, max(r.y, 0.0)));
  float s = max(dot(r, uSonne), 0.0);
  vec3 sf = mix(vec3(0.34, 0.36, 0.42), vec3(1.0, 0.66, 0.36), uGlobal);
  c += sf * (pow(s, 6.0) * 0.3 + pow(s, 48.0) * 0.7) * mix(0.3, 1.0, uGlobal);
  return c;
}
`;

export const NEBEL = /* glsl */ `
uniform float uNebelDichte;
uniform vec3 uSaum;
vec3 nebel(vec3 farbe, vec3 welt, float w, float skala) {
  vec3 v = welt - cameraPosition;
  float weit = length(v);
  // Die nächsten Schritte bleiben klar, erst dahinter verdichtet sich der Nebel
  float d = max(weit - 5.0, 0.0);
  float dichte = uNebelDichte * skala * (1.0 - 0.45 * w);
  float tief = mix(0.3, 1.0, exp(-max(welt.y, 0.0) * 0.05));
  float f = 1.0 - exp(-d * d * dichte * dichte * tief);
  // Über einem Wolkenmeer verschwimmt der Fuss ferner Berge im Dunst, statt hart auf den Wolken zu stehen
  if (uSaum.y > 0.0) f = max(f, uSaum.y * step(uSaum.x + 0.02, welt.y) * (1.0 - smoothstep(uSaum.x, uSaum.x + uSaum.z, welt.y)) * smoothstep(40.0, 120.0, weit));
  vec3 r = v / max(weit, 0.001);
  float s = pow(max(dot(r, uSonne), 0.0), 5.0);
  vec3 dunst = mix(uNebelFarbe, uNebelSonne, s);
  // Im erwachten Tal nimmt die Ferne die Farbe des Himmels an: Berge werden nach oben hin blau statt bleich
  dunst = mix(dunst, himmelGrund(r), smoothstep(0.03, 0.3, r.y) * 0.8 * uGlobal);
  return mix(farbe, dunst, f);
}
`;

export const LICHT = /* glsl */ `
uniform vec4 uLichter[${ANZAHL_LICHTER}];
uniform vec3 uLichtFarben[${ANZAHL_LICHTER}];
vec3 nahlicht(vec3 p) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${ANZAHL_LICHTER}; i++) {
    vec4 l = uLichter[i];
    float a = max(0.0, 1.0 - distance(p, l.xyz) / l.w);
    sum += uLichtFarben[i] * a * a;
  }
  return sum;
}
`;

/** Alles, was eigene Schattierungen brauchen, in einem Stück. */
export const KOPF = RAUSCHEN + WACH + HIMMEL + NEBEL + LICHT;

export interface MatOpt {
  farbe?: THREE.ColorRepresentation;
  vertexColors?: boolean;
  /** Wie stark sich die Spitze im Wind bewegt (gewichtet mit der Höhe im Objekt) */
  wind?: number;
  /** Wie stark sich das Ding im Windfeld der Windebene um seinen Fuss biegt (0 = gar nicht) */
  biege?: number;
  /** 1 = immer in Farbe, auch wenn das Tal ringsum schläft */
  immer?: number;
  leuchten?: number;
  /** Wie stark der Dunst im erwachten Tal wirkt (1 = normal) */
  nebel?: number;
  /** Wie stark der Nebel im schlafenden Tal wirkt (1 = normal) */
  nebelSchlaf?: number;
  /** kantige Flächen statt weicher Rundung */
  kantig?: boolean;
  /** feine Farbflecken wie gemalt, für grosse Flächen */
  detail?: number;
  /** Normale zeigt immer nach oben (Gras wird wie der Boden beleuchtet) */
  normalOben?: boolean;
  side?: THREE.Side;
  /** eigener Zusatz für die Farbe, zum Beispiel Wege auf dem Boden */
  zusatz?: Zusatz;
}

export interface Zusatz {
  /** eindeutiger Name, damit die Schattierung nur einmal übersetzt wird */
  name: string;
  kopf: string;
  farbe: string;
  uniforms: Record<string, THREE.IUniform>;
}

export interface Eigen {
  uWind: { value: number };
  uBiege: { value: number };
  uImmer: { value: number };
  uLeuchten: { value: number };
  uNebelSkala: { value: number };
  uNebelSchlaf: { value: number };
  uWachsen: { value: number };
  uDetail: { value: number };
}

export const eigen = (m: THREE.Material): Eigen => m.userData.u as Eigen;

const VERTEX_KOPF = /* glsl */ `
uniform float uZeit;
uniform float uWind;
uniform float uBiege;
uniform float uWachsen;
uniform vec2 uWindRicht;
uniform vec4 uWindFeld;
uniform vec4 uStill;
uniform vec4 uSchutz;
uniform vec4 uFlecken[${ANZAHL_FLECKEN}];
uniform float uGlobal;
varying vec3 vWelt;
varying float vBoe;
float boeAn(vec2 p) {
  float entlang = dot(p, uWindRicht), quer = dot(p, vec2(-uWindRicht.y, uWindRicht.x));
  float f = (entlang - uZeit * ${BOE_TEMPO.toFixed(1)}) / ${BOE_ABSTAND.toFixed(1)} + 0.1 * sin(quer * 0.045 + 1.3) + 0.05 * sin(quer * 0.11 - 0.7);
  float k = floor(f), a = 1.0 - (f - k);
  float form = smoothstep(0.0, 0.07, a) * (1.0 - smoothstep(0.07, 0.34, a));
  return form * (0.55 + 0.45 * (0.5 + 0.5 * sin(k * 2.399))) * (0.7 + 0.3 * sin(quer * 0.07 + k * 2.1));
}
float wachDa(vec2 p) {
  float w = uGlobal * uGlobal * 0.85;
  float wob = sin(p.x * 0.45) * cos(p.y * 0.38) * 1.6 + sin(p.x * 1.3 + p.y * 0.9) * 0.5;
  for (int i = 0; i < ${ANZAHL_FLECKEN}; i++) {
    vec4 s = uFlecken[i];
    w = max(w, s.w * (1.0 - smoothstep(s.z * 0.5, s.z, distance(p, s.xy) + wob)));
  }
  return clamp(w, 0.0, 1.0);
}
`;

const VERTEX_PROJEKT = /* glsl */ `
vec4 wPos = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  wPos = instanceMatrix * wPos;
#endif
wPos = modelMatrix * wPos;
float schwung = uWind * position.y;
float boe = 0.6 + 0.4 * sin(uZeit * 0.7 + wPos.x * 0.11 + wPos.z * 0.07);
wPos.x += (sin(uZeit * 1.6 + wPos.x * 0.55 + wPos.z * 0.4) * 0.7 + 0.35) * schwung * boe;
wPos.z += cos(uZeit * 1.3 + wPos.x * 0.3 - wPos.z * 0.45) * schwung * boe * 0.6;
vBoe = 0.0;
// Im Windfeld biegen sich Halme und Blumen um ihren Fuss: mit dem Wind, in den Böen tiefer, im Sturm hastig
if (uBiege > 0.0 && uWindFeld.w > 0.0) {
  vec4 fuss = vec4(0.0, 0.0, 0.0, 1.0);
  #ifdef USE_INSTANCING
    fuss = instanceMatrix * fuss;
  #endif
  fuss = modelMatrix * fuss;
  float b = boeAn(fuss.xz);
  float wa = wachDa(fuss.xz);
  float hinter = fuss.x - uSchutz.x;
  float schutz = uSchutz.w * step(0.0, hinter) * (1.0 - smoothstep(2.0, 7.5, hinter)) * (1.0 - smoothstep(0.0, 2.5, max(uSchutz.y - fuss.z, fuss.z - uSchutz.z)));
  vec2 vonMir = fuss.xz - uStill.xy;
  float still = uStill.w * (1.0 - smoothstep(uStill.z * 0.55, uStill.z, length(vonMir)));
  float sturm = uWindFeld.z * (1.0 - wa) * (1.0 - 0.6 * schutz);
  float kraft = (mix(uWindFeld.x, 0.26, wa) + uWindFeld.y * b) * (1.0 - 0.75 * schutz) * (1.0 - 0.8 * still);
  float ph = uZeit * mix(1.7, 6.5, sturm) + fuss.x * 0.31 + fuss.z * 0.23;
  kraft += sin(ph) * mix(0.07, 0.2, sturm) + sin(ph * 2.3 + 1.7) * 0.1 * sturm;
  vec2 quer = vec2(-uWindRicht.y, uWindRicht.x);
  float seite = dot(vonMir, quer) < 0.0 ? -1.0 : 1.0;
  vec2 richt = normalize(uWindRicht + quer * (seite * still * (0.5 + 1.8 * b) + sin(ph * 0.7) * 0.3 * sturm));
  float hy = wPos.y - fuss.y;
  float phi = clamp(kraft * uBiege * position.y, -0.4, 1.45);
  wPos.xz += richt * hy * sin(phi);
  wPos.y = fuss.y + hy * cos(phi);
  vBoe = b * (1.0 - 0.8 * still) * (1.0 - schutz) * smoothstep(0.0, 0.35, position.y * uBiege);
}
vWelt = wPos.xyz;
vec4 mvPosition = viewMatrix * wPos;
gl_Position = projectionMatrix * mvPosition;
`;

const FRAGMENT_KOPF = /* glsl */ `
uniform float uImmer;
uniform float uLeuchten;
uniform float uNebelSkala;
uniform float uNebelSchlaf;
uniform float uDetail;
varying vec3 vWelt;
varying float vBoe;
${KOPF}
`;

const fragmentFarbe = (zusatz: string) => /* glsl */ `
#include <color_fragment>
float wach = max(uImmer, wachAn(vWelt.xz));
if (uDetail > 0.0) {
  float grob = fbm(vWelt.xz * 0.5);
  float fein = weich(vWelt.xz * 4.5);
  diffuseColor.rgb *= 1.0 + uDetail * ((grob - 0.5) * 0.6 + (fein - 0.5) * 0.2);
}
${zusatz}
// Wo eine Böe die Halme niederdrückt, glänzen sie silbrig
diffuseColor.rgb *= 1.0 + 0.4 * vBoe;
diffuseColor.rgb = schlafFarbe(diffuseColor.rgb, wach);
`;

const FRAGMENT_ENDE = /* glsl */ `
float lokal = wach * (1.0 - uGlobal);
outgoingLight *= mix(vec3(1.0), vec3(1.55, 1.34, 1.02), lokal);
outgoingLight += diffuseColor.rgb * (nahlicht(vWelt) + uLeuchten * wach);
// Was durch den Nebel des schlafenden Tals scheinen darf (der Gipfel), taucht erst weit oben aus ihm auf
float nebelUnten = mix(1.0, uNebelSchlaf, smoothstep(50.0, 125.0, vWelt.y));
outgoingLight = nebel(outgoingLight, vWelt, wach, mix(nebelUnten, uNebelSkala, uGlobal));
#include <opaque_fragment>
`;

const NORMAL_OBEN = /* glsl */ `
float faceDirection = 1.0;
vec3 normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
vec3 nonPerturbedNormal = normal;
`;

/** Material mit Licht und Schatten von Three.js, erweitert um Schlafen, Nebel, Wind und Nahlicht. */
export function wachMaterial(o: MatOpt = {}): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({
    color: o.farbe ?? 0xffffff,
    vertexColors: o.vertexColors ?? false,
    flatShading: o.kantig ?? false,
    side: o.side ?? THREE.FrontSide,
  });
  const e: Eigen = {
    uWind: { value: o.wind ?? 0 },
    uBiege: { value: o.biege ?? 0 },
    uImmer: { value: o.immer ?? 0 },
    uLeuchten: { value: o.leuchten ?? 0 },
    uNebelSkala: { value: o.nebel ?? 1 },
    uNebelSchlaf: { value: o.nebelSchlaf ?? 1 },
    uWachsen: { value: 1 },
    uDetail: { value: o.detail ?? 0 },
  };
  m.userData.u = e;
  const oben = !!o.normalOben;
  const z = o.zusatz;
  m.customProgramCacheKey = () => 'wach' + (oben ? '-oben' : '') + (z ? '-' + z.name : '');
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, e, z ? z.uniforms : {});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERTEX_KOPF)
      .replace('#include <begin_vertex>', 'vec3 transformed = position * uWachsen;')
      .replace('#include <project_vertex>', VERTEX_PROJEKT);
    let f = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAGMENT_KOPF + (z ? z.kopf : ''))
      .replace('#include <color_fragment>', fragmentFarbe(z ? z.farbe : ''))
      .replace('#include <opaque_fragment>', FRAGMENT_ENDE);
    if (oben) f = f.replace('#include <normal_fragment_begin>', NORMAL_OBEN);
    sh.fragmentShader = f;
  };
  return m;
}

/** Eigene Schattierung (Himmel, Wasser, Lichtpunkte) mit denselben gemeinsamen Werten. */
export function eigenMaterial(p: THREE.ShaderMaterialParameters & { uniforms?: Record<string, THREE.IUniform> }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ ...p, uniforms: { ...u, ...(p.uniforms ?? {}) } });
}

/** Abschluss jeder eigenen Schattierung: Tonwerte und Farbraum wie bei allen anderen Materialien. */
export const AUSGABE = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
