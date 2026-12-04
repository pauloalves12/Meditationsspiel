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
};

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
vec3 nebel(vec3 farbe, vec3 welt, float w, float skala) {
  vec3 v = welt - cameraPosition;
  float weit = length(v);
  // Die nächsten Schritte bleiben klar, erst dahinter verdichtet sich der Nebel
  float d = max(weit - 5.0, 0.0);
  float dichte = uNebelDichte * skala * (1.0 - 0.45 * w);
  float tief = mix(0.3, 1.0, exp(-max(welt.y, 0.0) * 0.05));
  float f = 1.0 - exp(-d * d * dichte * dichte * tief);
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
uniform float uWachsen;
varying vec3 vWelt;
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
