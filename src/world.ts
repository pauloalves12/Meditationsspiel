// Das Nebeltal: Gelände, Himmel, Pflanzen, Wasser und alles, was erwachen kann.
// Die ganze Landschaft entsteht im Code. Jede Farbe hat einen schlafenden und
// einen erwachten Zustand, zwischen denen die Schattierung stufenlos blendet.

import * as THREE from 'three';
import { mergeGeometries as mergeRoh } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const mergeGeometries = (g: THREE.BufferGeometry[]): THREE.BufferGeometry =>
  mergeRoh(g.map((x) => (x.index ? x.toNonIndexed() : x)))!;
import { WECKBAR, ORTE } from './content';

export const WASSER_Y = -0.5;
const ANZAHL_FLECKEN = 10; // 8 weckbare Dinge + 2 Orte der Stille

// ---------- Hilfen ----------

function zufall(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const glatt = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const misch = (a: number, b: number, t: number): number => a + (b - a) * t;

function abstandLinie(x: number, z: number, p: number[][]): number {
  let best = Infinity;
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i][0], az = p[i][1], bx = p[i + 1][0], bz = p[i + 1][1];
    const dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) best = d;
  }
  return best;
}

const BACH = [[-22, -4], [-13, -12], [-5, -21], [-1, -30], [1, -39]];
const WEGE = [
  [[0, 34], [-3, 22], [-6.2, 14.5], [-2, 2], [3, -10], [6.5, -23], [7.6, -33]],
  [[-2, 2], [-5.5, -8], [-9, -16.5], [-14, -21.5]],
];
export const LATERNEN_ORTE = [[-1.6, 27], [-3.4, 7.5], [1.8, -5], [5.6, -17], [8.4, -28.5], [-6.6, -11.5]];

const wegAbstand = (x: number, z: number) => Math.min(abstandLinie(x, z, WEGE[0]), abstandLinie(x, z, WEGE[1]));
const bachAbstand = (x: number, z: number) => abstandLinie(x, z, BACH);

export function hoehe(x: number, z: number): number {
  let h = 0.011 * x * x;
  h += 0.012 * Math.max(0, z - 24) ** 2;
  h += Math.sin(x * 0.13 + 1.7) * Math.cos(z * 0.11 + 0.3) * 0.7;
  h += Math.sin(x * 0.31 + z * 0.17) * 0.3 + Math.sin(x * 0.71 - z * 0.53) * 0.09;
  h += 1.6 * Math.exp(-((x + 17) ** 2 + (z + 24) ** 2) / 50);
  const see = glatt(-30, -44, z) * (1 - glatt(26, 46, Math.abs(x)));
  h = misch(h, -2.6, Math.max(see, glatt(-46, -72, z)));
  h -= 0.6 * (1 - glatt(0.7, 2.4, bachAbstand(x, z)));
  return h;
}

export function begehbar(x: number, z: number): boolean {
  if (Math.abs(x) > 33 || z > 42 || z < -38) return false;
  // Nur am See versperrt Wasser den Weg. Senken im Tal bleiben begehbar.
  if (z > -29) return true;
  return hoehe(x, z) > WASSER_Y + 0.12;
}

function faerbe(geo: THREE.BufferGeometry, hex: string | number): THREE.BufferGeometry {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function scheinTextur(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const v = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  v.addColorStop(0, 'rgba(255,255,255,1)');
  v.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  v.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// ---------- Schattierung ----------

const WACH_GLSL = /* glsl */ `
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
`;

const NEBEL_GLSL = /* glsl */ `
uniform vec3 uNebelFarbe;
uniform float uNebelDichte;
vec3 nebel(vec3 farbe, vec3 welt, float w, float skala) {
  float d = length(welt - cameraPosition);
  float dichte = uNebelDichte * skala * (1.0 - 0.45 * w);
  float f = 1.0 - exp(-d * d * dichte * dichte);
  return mix(farbe, uNebelFarbe, f);
}
`;

const VERTEX = /* glsl */ `
uniform float uZeit;
uniform float uWind;
uniform float uWachsen;
uniform float uVerlauf;
uniform vec3 uFarbe;
varying vec3 vWelt;
varying vec3 vFarbe;
void main() {
  vec4 wp = vec4(position * uWachsen, 1.0);
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
  wp = modelMatrix * wp;
  float schwung = uWind * position.y;
  wp.x += sin(uZeit * 1.3 + wp.x * 0.35 + wp.z * 0.27) * schwung;
  wp.z += cos(uZeit * 1.1 + wp.x * 0.21 - wp.z * 0.3) * schwung * 0.6;
  vWelt = wp.xyz;
  vFarbe = uFarbe * mix(1.0, 0.62 + 1.1 * position.y, uVerlauf);
  #ifdef USE_COLOR
    vFarbe *= color;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vFarbe *= instanceColor;
  #endif
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uSonne;
uniform float uImmer;
uniform float uLeuchten;
uniform float uNebelSkala;
uniform float uFlach;
varying vec3 vWelt;
varying vec3 vFarbe;
${WACH_GLSL}
${NEBEL_GLSL}
void main() {
  vec3 n = mix(normalize(cross(dFdx(vWelt), dFdy(vWelt))), vec3(0.0, 1.0, 0.0), uFlach);
  float w = max(uImmer, wachAn(vWelt.xz));
  vec3 c = vFarbe;
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  vec3 schlaf = mix(vec3(l), vec3(0.40, 0.45, 0.54), 0.5) * 0.85;
  c = mix(schlaf, c, w);
  float diff = max(dot(n, uSonne), 0.0);
  float hell = max(w, uGlobal);
  vec3 umgebung = mix(vec3(0.6, 0.64, 0.74), vec3(0.62, 0.6, 0.7), hell);
  vec3 sonne = mix(vec3(0.42, 0.44, 0.5), vec3(1.05, 0.9, 0.68), hell);
  vec3 farbe = c * (umgebung + sonne * diff) + c * uLeuchten;
  farbe = 1.0 - exp(-farbe * 1.3);
  gl_FragColor = vec4(nebel(farbe, vWelt, w, uNebelSkala), 1.0);
}
`;

export interface MatOpt {
  farbe?: string | number;
  vertexColors?: boolean;
  wind?: number;
  immer?: number;
  leuchten?: number;
  nebel?: number;
  flach?: number;
  verlauf?: number;
  side?: THREE.Side;
}

export class Welt {
  scene = new THREE.Scene();
  gelaende!: THREE.Mesh;
  u = {
    uZeit: { value: 0 },
    uGlobal: { value: 0 },
    uFlecken: { value: [] as THREE.Vector4[] },
    uNebelFarbe: { value: new THREE.Color() },
    uNebelDichte: { value: 0.045 },
    uSonne: { value: new THREE.Vector3(-0.45, 0.8, 0.38).normalize() },
  };
  // Zielwerte der Flecken: [radius, stärke]
  private fleckZiel: number[][] = [];
  globalZiel = 0;
  /** Geglätteter Wachheitsgrad pro weckbarem Ding, 0 bis 1 */
  wach: Record<string, number> = {};
  private wachZiel: Record<string, number> = {};
  schein = scheinTextur();

  faehre = new THREE.Group();
  faehrfrau = new THREE.Group();
  atemRing!: THREE.Mesh;
  zielRing!: THREE.Mesh;

  private himmel!: THREE.Mesh;
  private marken: { id: string; sprite: THREE.Sprite }[] = [];
  private ortSaeulen: THREE.Sprite[] = [];
  private schwaden: { s: THREE.Sprite; x: number; z: number; v: number; g: number }[] = [];
  private laternen: { mat: THREE.ShaderMaterial; glanz: THREE.Sprite }[] = [];
  private krone = new THREE.Group();
  private bruecke = new THREE.Group();
  private bachMat!: THREE.ShaderMaterial;
  private quellWasser!: THREE.Mesh;
  private perlen: THREE.Mesh[] = [];
  private wiesenMat!: THREE.ShaderMaterial;
  private staub!: THREE.Points;
  private gluehen!: THREE.Points;
  private voegel: { g: THREE.Group; r: number; h: number; p: number; v: number }[] = [];
  private bootLicht!: THREE.Sprite;
  private bootLampe!: THREE.ShaderMaterial;
  private gipfelGlanz!: THREE.Sprite;
  private blumen!: THREE.InstancedMesh;
  private blumenAnzahl = 0;
  private wachsend: { i: number; t: number; x: number; z: number; s: number; r: number }[] = [];
  private mobil: boolean;
  private rnd = zufall(7);

  constructor(mobil: boolean) {
    this.mobil = mobil;
    for (let i = 0; i < ANZAHL_FLECKEN; i++) {
      const w = WECKBAR[i];
      const o = ORTE[i - WECKBAR.length];
      this.u.uFlecken.value.push(new THREE.Vector4(w ? w.x : o.x, w ? w.z : o.z, w ? w.radius : 6, 0));
      this.fleckZiel.push([w ? w.radius : 6, 0]);
    }
    for (const w of WECKBAR) {
      this.wach[w.id] = 0;
      this.wachZiel[w.id] = 0;
    }
    this.baueHimmel();
    this.baueGelaende();
    this.baueWasser();
    this.bauePflanzen();
    this.baueOrte();
    this.baueWeckbares();
    this.baueSteg();
    this.baueFerne();
    this.baueLuft();
    this.baueZeiger();
  }

  mat(o: MatOpt = {}): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        ...this.u,
        uFarbe: { value: new THREE.Color(o.farbe ?? 0xffffff) },
        uWind: { value: o.wind ?? 0 },
        uImmer: { value: o.immer ?? 0 },
        uLeuchten: { value: o.leuchten ?? 0 },
        uNebelSkala: { value: o.nebel ?? 1 },
        uWachsen: { value: 1 },
        uFlach: { value: o.flach ?? 0 },
        uVerlauf: { value: o.verlauf ?? 0 },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      vertexColors: o.vertexColors ?? false,
      side: o.side ?? THREE.FrontSide,
    });
  }

  /** Dieselbe Rechnung wie in der Schattierung, für Dinge, die im Code gesteuert werden. */
  wachAn(x: number, z: number): number {
    const g = this.u.uGlobal.value;
    let w = g * g * 0.85;
    const wob = Math.sin(x * 0.45) * Math.cos(z * 0.38) * 1.6 + Math.sin(x * 1.3 + z * 0.9) * 0.5;
    for (const s of this.u.uFlecken.value) {
      const d = Math.hypot(x - s.x, z - s.y) + wob;
      w = Math.max(w, s.w * (1 - glatt(s.z * 0.5, s.z, d)));
    }
    return Math.min(1, Math.max(0, w));
  }

  // ---------- Aufbau ----------

  private baueHimmel(): void {
    const m = new THREE.ShaderMaterial({
      uniforms: { uGlobal: this.u.uGlobal, uNebelFarbe: this.u.uNebelFarbe },
      vertexShader: `varying vec3 vR; void main(){ vR = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uGlobal; uniform vec3 uNebelFarbe; varying vec3 vR;
        void main(){
          vec3 r = normalize(vR);
          vec3 zenit = mix(vec3(0.40,0.45,0.54), vec3(0.33,0.50,0.80), uGlobal);
          vec3 c = mix(uNebelFarbe, zenit, smoothstep(0.0, 0.6, r.y));
          float s = max(dot(r, normalize(vec3(0.12, 0.2, -1.0))), 0.0);
          c += mix(vec3(0.10,0.10,0.12), vec3(1.0,0.70,0.40), uGlobal) * (pow(s, 5.0) * 0.32 + pow(s, 48.0) * 0.5);
          gl_FragColor = vec4(c, 1.0);
        }`,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.himmel = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), m);
    this.himmel.renderOrder = -10;
    this.himmel.frustumCulled = false;
    this.scene.add(this.himmel);
  }

  private baueGelaende(): void {
    const seg = this.mobil ? 110 : 170;
    const geo = new THREE.PlaneGeometry(150, 150, seg, seg);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -6);
    const pos = geo.attributes.position;
    const farben = new Float32Array(pos.count * 3);
    const gras1 = new THREE.Color('#6d9a48'), gras2 = new THREE.Color('#93b354');
    const fels = new THREE.Color('#8c8679'), weg = new THREE.Color('#bfa97c');
    const sand = new THREE.Color('#c2b58c'), bett = new THREE.Color('#7f7b66');
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = hoehe(x, z);
      pos.setY(i, h);
      const n = 0.5 + 0.5 * Math.sin(x * 0.9 + Math.sin(z * 0.7) * 2) * Math.cos(z * 0.8);
      c.copy(gras1).lerp(gras2, n);
      c.lerp(fels, glatt(5.5, 10, h + n * 1.5));
      c.lerp(sand, 1 - glatt(WASSER_Y + 0.1, WASSER_Y + 0.9, h));
      c.lerp(bett, (1 - glatt(0.5, 1.6, bachAbstand(x, z))) * 0.8);
      c.lerp(weg, (1 - glatt(0.6, 1.5, wegAbstand(x, z))) * 0.9);
      farben[i * 3] = c.r;
      farben[i * 3 + 1] = c.g;
      farben[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(farben, 3));
    this.gelaende = new THREE.Mesh(geo, this.mat({ vertexColors: true }));
    this.scene.add(this.gelaende);
  }

  private wasserMat(fliessend: boolean): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: { ...this.u, uFortschritt: { value: fliessend ? 0 : 1 }, uFliessend: { value: fliessend ? 1 : 0 } },
      vertexShader: `varying vec3 vWelt; varying vec2 vUv; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vWelt = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        uniform float uZeit; uniform float uFortschritt; uniform float uFliessend;
        varying vec3 vWelt; varying vec2 vUv;
        ${WACH_GLSL}
        ${NEBEL_GLSL}
        void main(){
          if (vUv.y > uFortschritt) discard;
          float w = mix(uGlobal, 1.0, uFliessend);
          vec3 tief = mix(vec3(0.36,0.41,0.48), vec3(0.20,0.50,0.60), w);
          vec3 glanz = mix(vec3(0.62,0.66,0.72), vec3(1.0,0.86,0.62), max(w * 0.6, uGlobal));
          float r = sin(vWelt.x * 0.8 + uZeit * 0.7 + sin(vWelt.z * 0.45 + uZeit * 0.3) * 2.0) * sin(vWelt.z * 1.9 - uZeit * 0.9);
          float fl = sin(vUv.y * 110.0 - uZeit * 4.0 + sin(vUv.x * 6.283) * 1.1);
          float sp = mix(smoothstep(0.72, 1.0, r), smoothstep(0.6, 1.0, fl) * 0.5, uFliessend);
          vec3 c = tief + glanz * sp * 0.38;
          float d = length(vWelt - cameraPosition);
          c = mix(c, glanz, smoothstep(18.0, 130.0, d) * 0.55 * (1.0 - uFliessend));
          float rand = mix(1.0, smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.y)), uFliessend);
          gl_FragColor = vec4(nebel(c, vWelt, w, 1.0), 0.9 * rand);
        }`,
      transparent: true,
      depthWrite: false,
    });
  }

  private baueWasser(): void {
    const see = new THREE.Mesh(new THREE.PlaneGeometry(420, 240), this.wasserMat(false));
    see.rotation.x = -Math.PI / 2;
    see.position.set(0, WASSER_Y, -138);
    this.scene.add(see);

    // Der Bach als Band entlang seines Laufs
    const kurve = new THREE.CatmullRomCurve3(BACH.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const n = 90;
    const p: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = kurve.getPoint(t), tan = kurve.getTangent(t);
      const nx = -tan.z, nz = tan.x;
      const b = 0.68 + 0.16 * Math.sin(t * 20);
      const y = Math.max(hoehe(a.x, a.z) + 0.36, WASSER_Y + 0.02);
      p.push(a.x - nx * b, y, a.z - nz * b, a.x + nx * b, y, a.z + nz * b);
      uv.push(0, t, 1, t);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.bachMat = this.wasserMat(true);
    this.bachMat.side = THREE.DoubleSide;
    this.scene.add(new THREE.Mesh(g, this.bachMat));
  }

  private streue(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    anzahl: number,
    fn: (i: number) => { x: number; z: number; y?: number; s: number; sy?: number; farbe?: THREE.Color } | null,
  ): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geo, mat, anzahl);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const weiss = new THREE.Color(1, 1, 1);
    let k = 0;
    for (let i = 0; i < anzahl * 4 && k < anzahl; i++) {
      const o = fn(i);
      if (!o) continue;
      e.set(0, this.rnd() * Math.PI * 2, 0);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(o.x, o.y ?? hoehe(o.x, o.z), o.z), q, new THREE.Vector3(o.s, o.sy ?? o.s, o.s));
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(k, o.farbe ?? weiss);
      k++;
    }
    mesh.count = k;
    mesh.instanceMatrix.needsUpdate = true;
    this.scene.add(mesh);
    return mesh;
  }

  private nadelbaum(): THREE.BufferGeometry {
    return mergeGeometries([
      faerbe(new THREE.CylinderGeometry(0.12, 0.2, 1, 5).translate(0, 0.5, 0), '#6b5645'),
      faerbe(new THREE.ConeGeometry(0.95, 1.7, 6).translate(0, 1.65, 0), '#3f7a4c'),
      faerbe(new THREE.ConeGeometry(0.7, 1.4, 6).translate(0, 2.55, 0), '#4f8f55'),
      faerbe(new THREE.ConeGeometry(0.42, 1.0, 6).translate(0, 3.3, 0), '#62a35e'),
    ]);
  }

  private bauePflanzen(): void {
    const r = this.rnd;
    const frei = (x: number, z: number, rand: number) =>
      wegAbstand(x, z) > rand && bachAbstand(x, z) > rand + 0.6 && hoehe(x, z) > WASSER_Y + 0.4;
    const fern = (x: number, z: number) =>
      Math.hypot(x + 7, z - 13) > 5.5 && Math.hypot(x + 17, z + 24) > 5 && Math.hypot(x - 8, z + 34) > 4 && Math.hypot(x - 16, z + 10) > 9;

    // Nadelbäume an den Hängen
    this.streue(this.nadelbaum(), this.mat({ vertexColors: true, wind: 0.012 }), this.mobil ? 130 : 210, () => {
      const x = (r() * 2 - 1) * 58, z = -34 + r() * 96;
      const hang = Math.abs(x) > (z > 26 ? 19 : 13.5) + r() * 9;
      if (!hang || !frei(x, z, 2) || !fern(x, z)) return null;
      const t = 0.8 + r() * 0.4;
      return { x, z, s: 0.9 + r() * 0.9, farbe: new THREE.Color(t, t, t * (0.9 + r() * 0.2)) };
    });

    // Laubbäume im Hain
    const laub = mergeGeometries([
      faerbe(new THREE.CylinderGeometry(0.14, 0.22, 1.5, 5).translate(0, 0.75, 0), '#705a48'),
      faerbe(new THREE.IcosahedronGeometry(1.05, 0).translate(0, 2.2, 0), '#8fb24a'),
      faerbe(new THREE.IcosahedronGeometry(0.7, 0).translate(0.55, 2.9, 0.2), '#b7c452'),
    ]);
    this.streue(laub, this.mat({ vertexColors: true, wind: 0.02 }), 16, () => {
      // Bäume stehen hinter der Mitte, damit sie die Figur nicht verdecken
      const w = Math.PI + r() * Math.PI * 1.15 - 0.25, d = 3.5 + r() * 6.5;
      const x = 16.5 + Math.cos(w) * d, z = -10.5 + Math.sin(w) * d;
      if (!frei(x, z, 1.6)) return null;
      const t = 0.85 + r() * 0.3;
      return { x, z, s: 0.9 + r() * 0.7, farbe: new THREE.Color(t, t * (0.92 + r() * 0.16), t) };
    });

    // Felsen
    this.streue(faerbe(new THREE.DodecahedronGeometry(0.6, 0), '#99948a'), this.mat({ vertexColors: true }), 70, () => {
      const x = (r() * 2 - 1) * 40, z = -36 + r() * 80;
      if (!frei(x, z, 1.6) || !fern(x, z)) return null;
      const t = 0.8 + r() * 0.35;
      return { x, z, y: hoehe(x, z) - 0.1, s: 0.4 + r() * 1.3, sy: 0.3 + r() * 0.9, farbe: new THREE.Color(t, t, t) };
    });

    // Gras
    const halm = new THREE.BufferGeometry();
    halm.setAttribute('position', new THREE.Float32BufferAttribute([-0.045, 0, 0, 0.045, 0, 0, 0.012, 0.42, 0], 3));
    this.streue(halm, this.mat({ wind: 0.22, side: THREE.DoubleSide, flach: 1, verlauf: 1 }), this.mobil ? 9000 : 20000, () => {
      const x = (r() * 2 - 1) * 34, z = -37 + r() * 82;
      if (!frei(x, z, 0.9) || hoehe(x, z) > 9) return null;
      const c = new THREE.Color().setHSL(0.23 + r() * 0.08, 0.4 + r() * 0.18, 0.4 + r() * 0.12);
      return { x, z, s: 0.7 + r() * 0.9, sy: 0.6 + r() * 1.1, farbe: c };
    });

    // Blumenwiese (wächst erst, wenn sie geweckt ist)
    const bluete = new THREE.OctahedronGeometry(0.1, 0).translate(0, 0.36, 0);
    this.wiesenMat = this.mat({ wind: 0.12, leuchten: 0.15 });
    this.wiesenMat.uniforms.uWachsen.value = 0.001;
    const farben = ['#f4c552', '#ea7391', '#f6f2e6', '#b68de2', '#ff9d5a'].map((f) => new THREE.Color(f));
    const wiese = this.streue(bluete, this.wiesenMat, 430, () => {
      const w = r() * Math.PI * 2, d = Math.sqrt(r()) * 15;
      const x = 6 + Math.cos(w) * d, z = 8 + Math.sin(w) * d;
      if (!frei(x, z, 0.8)) return null;
      return { x, z, s: 0.7 + r() * 0.9, farbe: farben[Math.floor(r() * farben.length)] };
    });
    wiese.frustumCulled = false;

    // Atemblumen: wachsen bei jeder Meditation dort, wo man sitzt
    this.blumen = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.17, 0).translate(0, 0.5, 0), this.mat({ immer: 1, leuchten: 0.3, wind: 0.1 }), 400);
    this.blumen.count = 0;
    this.blumen.frustumCulled = false;
    this.scene.add(this.blumen);
  }

  static BLUMENFARBEN = ['#ffd76a', '#ff8fa8', '#fff6e0', '#c9a2ff', '#ffb070', '#9be3d0'];

  blumeDazu(x: number, z: number, farbe: number, wachsen: boolean): void {
    if (this.blumenAnzahl >= 400) return;
    const i = this.blumenAnzahl++;
    const s = 0.8 + ((i * 37) % 10) / 12, rot = i * 2.4;
    this.blumen.setColorAt(i, new THREE.Color(Welt.BLUMENFARBEN[farbe % Welt.BLUMENFARBEN.length]));
    this.setzeBlume(i, x, z, wachsen ? 0.001 : s, rot);
    if (wachsen) this.wachsend.push({ i, t: 0, x, z, s, r: rot });
    this.blumen.count = this.blumenAnzahl;
    if (this.blumen.instanceColor) this.blumen.instanceColor.needsUpdate = true;
  }

  private setzeBlume(i: number, x: number, z: number, s: number, rot: number): void {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, hoehe(x, z), z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)),
      new THREE.Vector3(s, s, s),
    );
    this.blumen.setMatrixAt(i, m);
    this.blumen.instanceMatrix.needsUpdate = true;
  }

  private stelle(mesh: THREE.Object3D, x: number, z: number, dy = 0): THREE.Object3D {
    mesh.position.set(x, hoehe(x, z) + dy, z);
    this.scene.add(mesh);
    return mesh;
  }

  private baueOrte(): void {
    // Ort 1: der Steinkreis
    const [o1, o2] = ORTE;
    const steinMat = this.mat({ farbe: '#a29d92' });
    for (let i = 0; i < 7; i++) {
      const w = (i / 7) * Math.PI * 2 + 0.3;
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), steinMat);
      s.scale.set(0.9, 1.5 + (i % 3) * 0.45, 0.8);
      s.rotation.y = w * 3;
      this.stelle(s, o1.x + Math.cos(w) * 3.1, o1.z + Math.sin(w) * 3.1, 0.45);
    }
    const sitz = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.22, 7), steinMat);
    this.stelle(sitz, o1.x, o1.z, 0.08);

    // Ort 2: der alte Baum
    const bx = -17, bz = -24, by = hoehe(bx, bz);
    const holz = this.mat({ farbe: '#6d5645' });
    const stamm = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.9, 4.4, 7), holz);
    stamm.position.set(bx, by + 2.1, bz);
    this.scene.add(stamm);
    const aeste: [number, number, number][] = [[0.9, 0.5, 0], [-0.8, 0.7, 0.4], [0.3, 0.6, -0.9], [-0.4, 0.5, 0.9], [0.7, 0.8, 0.7]];
    for (const [ax, ay, az] of aeste) {
      const ast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.2, 2.8, 5), holz);
      const richtung = new THREE.Vector3(ax, ay, az).normalize();
      ast.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), richtung);
      ast.position.set(bx, by + 4, bz).addScaledVector(richtung, 1.3);
      this.scene.add(ast);
    }
    const kronenFarben = ['#dcb64c', '#bcc55c', '#e6ca68', '#cfae45', '#a9bd58'];
    aeste.forEach(([ax, ay, az], i) => {
      const k = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5 + (i % 2) * 0.4, 0), this.mat({ farbe: kronenFarben[i], wind: 0.015, leuchten: 0.08 }));
      k.position.set(ax * 2.4, ay * 2.2, az * 2.4);
      k.rotation.set(i, i * 2, 0);
      this.krone.add(k);
    });
    const mitte = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 0), this.mat({ farbe: '#d4b850', wind: 0.015, leuchten: 0.08 }));
    mitte.position.y = 1.6;
    this.krone.add(mitte);
    this.krone.position.set(bx, by + 4.6, bz);
    this.krone.scale.setScalar(0.001);
    this.scene.add(this.krone);
    const wurzelstein = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.2, 6), steinMat);
    this.stelle(wurzelstein, o2.x, o2.z, 0.06);

    // Lichtsäulen zeigen die Orte der Stille von weitem
    for (const o of ORTE) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.schein, color: '#ffe9b8', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
      s.scale.set(2.2, 15, 1);
      s.position.set(o.x, hoehe(o.x, o.z) + 6.5, o.z);
      this.scene.add(s);
      this.ortSaeulen.push(s);
    }
  }

  private glanz(farbe: string, groesse: number): THREE.Sprite {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.schein, color: farbe, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.setScalar(groesse);
    return s;
  }

  private baueWeckbares(): void {
    const steinMat = this.mat({ farbe: '#9d988d' });
    const dunkel = this.mat({ farbe: '#4d4842' });

    // Quelle
    const q = WECKBAR[0];
    for (let i = 0; i < 6; i++) {
      const w = (i / 6) * Math.PI * 2;
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), steinMat);
      s.scale.y = 0.7;
      this.stelle(s, q.x + Math.cos(w) * 1.05, q.z + Math.sin(w) * 1.05, 0.2);
    }
    this.quellWasser = new THREE.Mesh(new THREE.CircleGeometry(0.95, 12), this.wasserMat(true));
    (this.quellWasser.material as THREE.ShaderMaterial).uniforms.uFortschritt.value = 1;
    this.quellWasser.rotation.x = -Math.PI / 2;
    this.stelle(this.quellWasser, q.x, q.z, 0.34);
    this.quellWasser.scale.setScalar(0.001);
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), this.mat({ farbe: '#bfe9ef', immer: 1, leuchten: 0.5 }));
      this.stelle(p, q.x + (i - 1.5) * 0.25, q.z + ((i * 7) % 3) * 0.2 - 0.2, 0.3);
      p.visible = false;
      this.perlen.push(p);
    }

    // Laternen
    for (const [x, z] of LATERNEN_ORTE) {
      const pfahl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.9, 5), dunkel);
      this.stelle(pfahl, x, z, 0.95);
      const dach = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.2, 5), dunkel);
      this.stelle(dach, x, z, 2.2);
      const m = this.mat({ farbe: '#ffd58a', immer: 0 });
      const lampe = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), m);
      this.stelle(lampe, x, z, 1.95);
      const g = this.glanz('#ffb960', 3.6);
      g.position.set(x, hoehe(x, z) + 1.95, z);
      this.scene.add(g);
      this.laternen.push({ mat: m, glanz: g });
    }

    // Brücke
    const b = WECKBAR[5];
    const quer = new THREE.Vector2(9, 8).normalize();
    const planke = this.mat({ farbe: '#a07c56' });
    for (let i = -4; i <= 4; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.62), planke);
      p.position.set(0, 0.55 - 0.03 * i * i, i * 0.68);
      p.rotation.x = -i * 0.06;
      this.bruecke.add(p);
    }
    for (const seite of [-0.85, 0.85]) {
      for (const zz of [-2.6, 0, 2.6]) {
        const pf = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 5), planke);
        pf.position.set(seite, 0.75 - (zz ? 0.4 : 0), zz);
        this.bruecke.add(pf);
      }
      const gel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 5.4), planke);
      gel.position.set(seite, 1.0, 0);
      this.bruecke.add(gel);
    }
    this.bruecke.rotation.y = Math.atan2(quer.x, quer.y);
    this.bruecke.position.set(b.x, hoehe(b.x + quer.x * 3, b.z + quer.y * 3) - 0.35, b.z);
    this.bruecke.scale.setScalar(0.001);
    this.scene.add(this.bruecke);

    // Schwebende Lichter markieren, was noch schläft
    for (const w of WECKBAR) {
      const s = this.glanz('#fff3d0', 1.6);
      s.material.opacity = 0.8;
      s.position.set(w.x, hoehe(w.x, w.z) + 1.7, w.z);
      if (w.id === 'faehre') s.position.set(9.6, WASSER_Y + 2.2, -39.2);
      if (w.id === 'baum') s.position.set(-19.4, hoehe(-19.4, -22.2) + 2.0, -22.2);
      this.scene.add(s);
      this.marken.push({ id: w.id, sprite: s });
    }
  }

  private figur(farbe: string, hoch: number): THREE.Group {
    const g = new THREE.Group();
    const umhang = new THREE.Mesh(new THREE.ConeGeometry(0.55, hoch, 7), this.mat({ farbe, immer: 1 }));
    umhang.position.y = hoch / 2;
    umhang.name = 'umhang';
    const kopf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 1), this.mat({ farbe: '#e9d2b8', immer: 1 }));
    kopf.position.y = hoch + 0.08;
    g.add(umhang, kopf);
    return g;
  }

  /** Die Wanderfigur. Ihr Funke wächst mit dem Rang. */
  baueWanderfigur(): { gruppe: THREE.Group; funke: THREE.Sprite; umhang: THREE.ShaderMaterial } {
    const g = this.figur('#8f919b', 1.5);
    const kapuze = new THREE.Mesh(new THREE.ConeGeometry(0.33, 0.5, 7), this.mat({ farbe: '#7b7d88', immer: 1 }));
    kapuze.position.set(0, 1.78, 0.06);
    kapuze.rotation.x = 0.25;
    g.add(kapuze);
    const funke = this.glanz('#ffd98a', 1.5);
    funke.material.opacity = 0.9;
    funke.position.set(0, 1.0, 0);
    g.add(funke);
    this.scene.add(g);
    const umhang = (g.getObjectByName('umhang') as THREE.Mesh).material as THREE.ShaderMaterial;
    return { gruppe: g, funke, umhang };
  }

  private baueSteg(): void {
    const holz = this.mat({ farbe: '#8d7257' });
    for (let i = 0; i < 9; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.78), holz);
      p.position.set(8, WASSER_Y + 0.62, -33.2 - i * 0.84);
      p.rotation.y = (i % 2 ? 1 : -1) * 0.03;
      this.scene.add(p);
    }
    for (const [x, z] of [[7.2, -35], [8.8, -35], [7.2, -38], [8.8, -38], [7.2, -40.2], [8.8, -40.2]]) {
      const pf = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 5), holz);
      pf.position.set(x, WASSER_Y - 0.3, z);
      this.scene.add(pf);
    }

    // Die Fähre
    const rumpf = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.55, 0.62, 6), this.mat({ farbe: '#9c6b4a' }));
    rumpf.scale.set(0.95, 1, 2.3);
    rumpf.position.y = 0.2;
    const bank = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.4), this.mat({ farbe: '#c79a6b' }));
    bank.position.set(0, 0.6, 0.6);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.7, 5), this.mat({ farbe: '#4d4842' }));
    mast.position.set(0, 1.2, -1.7);
    this.bootLampe = this.mat({ farbe: '#ffd58a' });
    const lampe = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), this.bootLampe);
    lampe.position.set(0, 2.1, -1.7);
    this.bootLicht = this.glanz('#ffb960', 4.5);
    this.bootLicht.position.copy(lampe.position);
    const innen = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.04, 6), this.mat({ farbe: '#5f4334' }));
    innen.scale.set(0.95, 1, 2.3);
    innen.position.y = 0.52;
    this.faehre.add(rumpf, innen, bank, mast, lampe, this.bootLicht);
    this.faehre.position.set(9.9, WASSER_Y, -38.6);
    this.scene.add(this.faehre);

    // Die Fährfrau
    const f = this.figur('#2f6272', 1.85);
    const hut = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.26, 8), this.mat({ farbe: '#d8c08a', immer: 1 }));
    hut.position.y = 2.2;
    const stange = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.2, 5), this.mat({ farbe: '#6d5645', immer: 1 }));
    stange.position.set(0.55, 1.5, 0);
    stange.rotation.z = -0.08;
    f.add(hut, stange);
    this.faehrfrau = f;
    f.position.set(6.6, hoehe(6.6, -32.6), -32.6);
    f.rotation.y = Math.PI * 0.9;
    this.scene.add(f);
  }

  private baueFerne(): void {
    // Das andere Ufer: der Flüsterwald
    const ufer = new THREE.Mesh(new THREE.BoxGeometry(700, 4, 80), this.mat({ farbe: '#476b4a', immer: 1, nebel: 0.5 }));
    ufer.position.set(0, -1.7, -168);
    this.scene.add(ufer);
    const r = this.rnd;
    this.streue(this.nadelbaum(), this.mat({ vertexColors: true, immer: 1, nebel: 0.5 }), 170, () => {
      const x = (r() * 2 - 1) * 190, z = -130 - r() * 34;
      const t = 0.7 + r() * 0.4;
      return { x, z, y: 0.3, s: 2.6 + r() * 3, farbe: new THREE.Color(t, t, t) };
    });

    // Der Gipfel, von Anfang an in der Ferne
    const berg = (x: number, z: number, breit: number, hoch: number, glanz: boolean) => {
      const g = new THREE.ConeGeometry(breit, hoch, 7, 6);
      const p = g.attributes.position;
      const farben = new Float32Array(p.count * 3);
      const fels = new THREE.Color('#6f7690'), schnee = new THREE.Color('#fbf4e8'), c = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const t = p.getY(i) / hoch + 0.5;
        p.setX(i, p.getX(i) + Math.sin(i * 12.9) * breit * 0.05 * (1 - t));
        c.copy(fels).lerp(schnee, glatt(0.55, 0.75, t + Math.sin(i * 3.1) * 0.06));
        farben.set([c.r, c.g, c.b], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(farben, 3));
      const m = new THREE.Mesh(g, this.mat({ vertexColors: true, immer: 1, nebel: 0.12 }));
      m.position.set(x, hoch / 2 - 4, z);
      this.scene.add(m);
      if (glanz) {
        this.gipfelGlanz = this.glanz('#ffe2a8', 90);
        this.gipfelGlanz.position.set(x, hoch - 6, z + 2);
        this.scene.add(this.gipfelGlanz);
      }
    };
    berg(22, -260, 70, 120, true);
    berg(-70, -250, 60, 70, false);
    berg(105, -270, 75, 82, false);
  }

  private punkte(anzahl: number, fn: () => [number, number, number], farbe: string, groesse: number): THREE.Points {
    const p = new Float32Array(anzahl * 3), ph = new Float32Array(anzahl);
    for (let i = 0; i < anzahl; i++) {
      p.set(fn(), i * 3);
      ph[i] = this.rnd() * 6.28;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uZeit: this.u.uZeit, uAlpha: { value: 0 }, uFarbe: { value: new THREE.Color(farbe) }, uGroesse: { value: groesse }, uTex: { value: this.schein } },
      vertexShader: `
        attribute float aPhase; uniform float uZeit; uniform float uGroesse; varying float vBlink;
        void main(){
          vec3 p = position;
          p.x += sin(uZeit * 0.21 + aPhase) * 1.6; p.y += sin(uZeit * 0.33 + aPhase * 1.7) * 0.6; p.z += cos(uZeit * 0.17 + aPhase * 2.3) * 1.6;
          vBlink = 0.55 + 0.45 * sin(uZeit * 1.4 + aPhase * 5.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = uGroesse * (0.6 + 0.6 * fract(aPhase)) * 180.0 / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform sampler2D uTex; uniform vec3 uFarbe; uniform float uAlpha; varying float vBlink;
        void main(){ float a = texture2D(uTex, gl_PointCoord).a * uAlpha * vBlink; gl_FragColor = vec4(uFarbe * a, a); }`,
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
    this.staub = this.punkte(this.mobil ? 160 : 320, () => {
      const x = (r() * 2 - 1) * 30, z = -36 + r() * 76;
      return [x, hoehe(x, z) + 0.4 + r() * 4.5, z];
    }, '#fff1d6', 0.16);
    this.gluehen = this.punkte(90, () => {
      const w = r() * 6.28, d = r() * 11;
      const x = 16 + Math.cos(w) * d, z = -10 + Math.sin(w) * d;
      return [x, hoehe(x, z) + 0.5 + r() * 3.2, z];
    }, '#e8ff9a', 0.3);

    // Nebelschwaden
    const n = this.mobil ? 26 : 44;
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.schein, color: '#c4ccd8', transparent: true, opacity: 0.3, depthWrite: false }));
      const x = (r() * 2 - 1) * 34, z = -40 + r() * 80;
      const g = 14 + r() * 16;
      s.scale.set(g, g * 0.5, 1);
      s.position.set(x, hoehe(x, z) + 1.5 + r() * 2.5, z);
      this.scene.add(s);
      this.schwaden.push({ s, x, z, v: 0.15 + r() * 0.3, g: 0.22 + r() * 0.2 });
    }

    // Vögel über dem Hain
    const fluegel = new THREE.BufferGeometry();
    fluegel.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, 0, 0, -0.12, 0.55, 0, 0], 3));
    const vm = this.mat({ farbe: '#3d4250', immer: 1, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const l = new THREE.Mesh(fluegel, vm), re = new THREE.Mesh(fluegel, vm);
      re.scale.x = -1;
      g.add(l, re);
      g.visible = false;
      this.scene.add(g);
      this.voegel.push({ g, r: 6 + r() * 7, h: 8 + r() * 4, p: r() * 6.28, v: 0.25 + r() * 0.2 });
    }
  }

  private baueZeiger(): void {
    const ring = new THREE.RingGeometry(0.978, 1, 96).rotateX(-Math.PI / 2);
    this.atemRing = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: '#ffdf9c', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false }));
    this.atemRing.renderOrder = 20;
    this.scene.add(this.atemRing);
    this.zielRing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.36, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3d0', transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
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
      this.u.uFlecken.value[i].w = 1;
    }
  }

  setzeOrt(i: number, radius: number, staerke: number, sofort = false): void {
    const k = WECKBAR.length + i;
    this.fleckZiel[k] = [radius, staerke];
    if (sofort) {
      this.u.uFlecken.value[k].z = radius;
      this.u.uFlecken.value[k].w = staerke;
    }
  }

  setzeGlobal(wert: number, sofort = false): void {
    this.globalZiel = wert;
    if (sofort) this.u.uGlobal.value = wert;
  }

  takt(dt: number, zeit: number, kamera: THREE.Camera): void {
    const u = this.u;
    u.uZeit.value = zeit;
    const k = 1 - Math.exp(-dt * 0.55);
    u.uGlobal.value += (this.globalZiel - u.uGlobal.value) * k * 0.6;
    const g = u.uGlobal.value;
    u.uFlecken.value.forEach((s, i) => {
      s.z += (this.fleckZiel[i][0] - s.z) * k;
      s.w += (this.fleckZiel[i][1] - s.w) * k;
    });
    for (const id in this.wach) this.wach[id] += (this.wachZiel[id] - this.wach[id]) * k;
    u.uNebelFarbe.value.set('#8c96a5').lerp(new THREE.Color('#f0d9b8'), g);
    u.uNebelDichte.value = misch(0.045, 0.012, g);
    this.himmel.position.copy(kamera.position);

    const w = this.wach;
    const weich = (x: number) => x * x * (3 - 2 * x);

    // Quelle und Bach
    this.quellWasser.scale.setScalar(Math.max(0.001, weich(w.quelle)));
    this.perlen.forEach((p, i) => {
      p.visible = w.quelle > 0.3;
      const t = (zeit * 0.9 + i * 0.27) % 1;
      p.position.y = hoehe(WECKBAR[0].x, WECKBAR[0].z) + 0.35 + Math.sin(t * Math.PI) * 0.55;
    });
    this.bachMat.uniforms.uFortschritt.value = w.bach * 1.02;

    // Wiese, Baum, Brücke
    this.wiesenMat.uniforms.uWachsen.value = Math.max(0.001, weich(w.wiese));
    this.krone.scale.setScalar(Math.max(0.001, weich(w.baum)) * (1 + Math.sin(zeit * 0.6) * 0.012));
    const b = weich(Math.min(1, w.bruecke * 1.4));
    this.bruecke.scale.set(Math.max(0.001, b), Math.max(0.001, b), 1);

    // Laternen
    this.laternen.forEach((l, i) => {
      const a = glatt(i * 0.12, i * 0.12 + 0.4, w.laternen);
      const flackern = 1 + Math.sin(zeit * 3.1 + i * 1.7) * 0.06;
      l.mat.uniforms.uImmer.value = a;
      l.mat.uniforms.uLeuchten.value = a * 1.3 * flackern;
      l.glanz.material.opacity = a * 0.55 * flackern;
    });
    this.bootLampe.uniforms.uImmer.value = w.faehre;
    this.bootLampe.uniforms.uLeuchten.value = w.faehre * 1.3;
    this.bootLicht.material.opacity = w.faehre * 0.6;

    // Luft
    (this.staub.material as THREE.ShaderMaterial).uniforms.uAlpha.value = 0.3 + 0.45 * g;
    (this.gluehen.material as THREE.ShaderMaterial).uniforms.uAlpha.value = w.hain * 0.95;
    for (const s of this.schwaden) {
      s.s.position.x = s.x + Math.sin(zeit * 0.05 * s.v * 6 + s.z) * 5;
      const a = this.wachAn(s.s.position.x, s.z);
      s.s.material.opacity = s.g * (1 - a) * (1 - g * 0.6);
      s.s.material.color.copy(u.uNebelFarbe.value).multiplyScalar(1.12);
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

    // Marken und Lichtsäulen
    for (const m of this.marken) {
      const a = 1 - glatt(0, 0.3, this.wachZiel[m.id] ? Math.max(w[m.id], 0.31) : 0);
      m.sprite.visible = a > 0.01;
      m.sprite.material.opacity = a * (0.6 + 0.3 * Math.sin(zeit * 2 + m.sprite.position.x));
      m.sprite.scale.setScalar(1.5 + Math.sin(zeit * 1.3 + m.sprite.position.z) * 0.25);
    }
    this.ortSaeulen.forEach((s, i) => (s.material.opacity = 0.3 + 0.12 * Math.sin(zeit * 0.8 + i * 2)));
    this.gipfelGlanz.material.opacity = 0.18 + 0.6 * g;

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
