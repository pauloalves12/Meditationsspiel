// Kleine Werkzeuge, um Körper zu formen, zu färben und zusammenzufügen.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Zufallszahlen, die bei jedem Start gleich sind. */
export function zufall(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const glatt = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const misch = (a: number, b: number, t: number): number => a + (b - a) * t;
export const klemme = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

export function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function rausch(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  return misch(misch(hash2(ix, iz), hash2(ix + 1, iz), ux), misch(hash2(ix, iz + 1), hash2(ix + 1, iz + 1), ux), uz);
}
export function fbm(x: number, z: number): number {
  let s = 0, a = 0.5;
  for (let i = 0; i < 4; i++) {
    s += a * rausch(x, z);
    x = x * 2.03 + 17.1;
    z = z * 2.03 + 17.1;
    a *= 0.5;
  }
  return s;
}

type Farbe = THREE.ColorRepresentation;

/** Eine Farbe für den ganzen Körper. */
export function faerbe(geo: THREE.BufferGeometry, farbe: Farbe): THREE.BufferGeometry {
  const c = new THREE.Color(farbe);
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

/** Farbverlauf von unten nach oben, gemessen an der Höhe des Körpers. */
export function verlauf(geo: THREE.BufferGeometry, unten: Farbe, oben: Farbe, kraft = 1): THREE.BufferGeometry {
  geo.computeBoundingBox();
  const b = geo.boundingBox!, p = geo.attributes.position;
  const a = new THREE.Color(unten), o = new THREE.Color(oben), c = new THREE.Color();
  const arr = new Float32Array(p.count * 3);
  const h = Math.max(1e-6, b.max.y - b.min.y);
  for (let i = 0; i < p.count; i++) {
    c.copy(a).lerp(o, Math.pow((p.getY(i) - b.min.y) / h, kraft));
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

/** Legt Moos, Schnee oder Ähnliches auf alles, was über einer bestimmten Höhe liegt. */
export function decke(geo: THREE.BufferGeometry, farbe: Farbe, ab: number, staerke = 0.7): THREE.BufferGeometry {
  geo.computeBoundingBox();
  const b = geo.boundingBox!, p = geo.attributes.position, col = geo.attributes.color;
  const f = new THREE.Color(farbe), c = new THREE.Color();
  const h = Math.max(1e-6, b.max.y - b.min.y);
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - b.min.y) / h + (hash2(p.getX(i) * 3.1, p.getZ(i) * 3.1) - 0.5) * 0.25;
    c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).lerp(f, glatt(ab - 0.12, ab + 0.12, t) * staerke);
    col.setXYZ(i, c.r, c.g, c.b);
  }
  return geo;
}

/** Verschiebt die Ecken ein wenig. Ecken am selben Ort bleiben beisammen, damit nichts aufreisst. */
export function zittere(geo: THREE.BufferGeometry, staerke: number, saat = 0): THREE.BufferGeometry {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = Math.round(x * 97) * 7.13 + Math.round(y * 97) * 3.71 + Math.round(z * 97) * 5.29 + saat * 11.7;
    const h = (n: number) => {
      const s = Math.sin(k * n) * 43758.5453;
      return (s - Math.floor(s)) * 2 - 1;
    };
    p.setXYZ(i, x + h(1.0) * staerke, y + h(1.7) * staerke * 0.6, z + h(2.3) * staerke);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Fügt mehrere Körper zu einem zusammen. */
export function verbinde(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const teile = geos.map((g0) => {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.deleteAttribute('uv');
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.color) faerbe(g, 0xffffff);
    return g;
  });
  return mergeGeometries(teile)!;
}

/** Körper, der durch Drehen eines Umrisses entsteht. Der Umriss läuft von unten nach oben. */
export function drehkoerper(umriss: [number, number][], teile = 18): THREE.BufferGeometry {
  return new THREE.LatheGeometry(umriss.map(([r, y]) => new THREE.Vector2(r, y)), teile);
}

/** Weicher Lichtfleck für Glanz und Schein. */
let scheinEinmal: THREE.Texture | null = null;

/** Weicher, runder Schein. Es gibt ihn nur einmal, alle Landschaften und Figuren teilen ihn. */
export function scheinTextur(): THREE.Texture {
  if (scheinEinmal) return scheinEinmal;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const v = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  v.addColorStop(0, 'rgba(255,255,255,1)');
  v.addColorStop(0.2, 'rgba(255,255,255,0.6)');
  v.addColorStop(0.55, 'rgba(255,255,255,0.14)');
  v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (scheinEinmal = t);
}

/** Dreht einen Winkel auf dem kürzesten Weg zu einem anderen, k = Anteil pro Schritt. */
export function dreheZu(von: number, zu: number, k: number): number {
  const d = Math.atan2(Math.sin(zu - von), Math.cos(zu - von));
  return von + d * Math.min(1, k);
}
