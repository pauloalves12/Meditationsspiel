// Das Nebeltal: Gelände, Pflanzen, Wasser und alles, was hier erwachen kann.
// Die ganze Landschaft entsteht im Code. Jede Farbe hat einen schlafenden und einen
// erwachten Zustand, zwischen denen die Schattierung stufenlos blendet.

import * as THREE from 'three';
import { NEBELTAL } from '../stufen/nebeltal';
import { u, wachMaterial, eigenMaterial, eigen } from '../material';
import { zufall, glatt, misch, klemme, hash2, rausch, fbm, faerbe, verlauf, decke, zittere, verbinde, dreheZu } from '../geo';
import { baueFaehrfrau, baueBoot, type Boot, type Figur } from '../figuren';
import { Grundwelt, type Stimmung } from '../grundwelt';
import {
  WASSER_Y, kurve, abstandLinie, weichMax, F, glsl, bodenZusatz, abstandKarte, seeFS, WELT_VS, BACH_FS,
  nadelbaum, laubbaum, fels, grasbueschel, bluete, stiel, type BodenOpt,
} from '../bausteine';

export { WASSER_Y };
const WECKBAR = NEBELTAL.weckbar, ORTE = NEBELTAL.orte;

// ---------- Lage der Dinge ----------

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

const STIMMUNG: Stimmung = {
  nebel: [NEBEL_SCHLAF, NEBEL_WACH],
  dunst: [DUNST_SCHLAF, DUNST_WACH],
  sonne: [SONNE_SCHLAF, SONNE_WACH],
  himmel: [HIMMEL_SCHLAF, HIMMEL_WACH],
  boden: [BODEN_SCHLAF, BODEN_WACH],
  gegen: [GEGEN_SCHLAF, GEGEN_WACH],
  dichte: [0.034, 0.0085],
  sonneKraft: [0.75, 3.6],
  schatten: [0.45, 0.94],
  himmelKraft: [2.3, 1.75],
  gegenKraft: [0.45, 0.65],
};

const MITTE = new THREE.Vector3(0, 0, -2);

// ---------- Schattierungen ----------

/** Wege und Bachbett im Boden des Tals */
const BODEN: BodenOpt = { name: 'boden', von: [-44, -52], groesse: [88, 104], bett: '#6f6a5c', wegRand: '#6b5236', weg: '#c4a878', kiesel: '#b5ad9f' };
const SEE_FS = seeFS({ tiefeVon: [-96, -160], tiefeGroesse: 192, ufer: -128, richtung: -1 });

// ---------- Das Tal ----------

export class Nebeltal extends Grundwelt {
  boot!: Boot;
  faehrfrau!: Figur;
  gelaende!: THREE.Mesh;

  private krone = new THREE.Group();
  private bruecke = new THREE.Group();
  private bachMat!: THREE.ShaderMaterial;
  private quellWasser!: THREE.Mesh;
  private perlen: THREE.Mesh[] = [];
  private wiesenMat: THREE.Material[] = [];
  private laternen: { mat: THREE.Material; glanz: THREE.Sprite }[] = [];
  private staub!: THREE.Points;
  private gluehen!: THREE.Points;
  private goldstaub!: THREE.Points;
  private voegel: { g: THREE.Group; r: number; h: number; p: number; v: number }[] = [];
  private falter: { g: THREE.Group; x: number; z: number; p: number; v: number }[] = [];

  constructor(mobil: boolean) {
    super(mobil, WECKBAR, ORTE, STIMMUNG);
    // Wer mit der Fähre zurückkommt, steht auf dem Steg und schaut ins Tal
    this.ankunft = { x: 8.0, z: -35.2, dreh: 0, blick: Math.PI * 0.86 };
    this.baueLicht(MITTE);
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

  hoehe(x: number, z: number): number {
    return hoehe(x, z);
  }

  get begegnung(): THREE.Group {
    return this.faehrfrau.gruppe;
  }

  protected plattform(x: number, z: number): number {
    if (aufSteg(x, z, -0.05)) return STEG.y;
    if (this.wachZiel.bruecke) {
      const dx = x - BR.x, dz = z - BR.z;
      const s = dx * BR.qx + dz * BR.qz, t = dx * BR.qz - dz * BR.qx;
      if (Math.abs(s) < BR.L + 0.25 && Math.abs(t) < BR.breit) return brueckeY(s);
    }
    return -Infinity;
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
    const karte = abstandKarte([-44, -52], [88, 104], wegAbstand, bachAbstand);
    this.texturen.push(karte);


    this.gelaende = new THREE.Mesh(geo, wachMaterial({ vertexColors: true, detail: 1, zusatz: bodenZusatz(karte, BODEN) }));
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
    this.texturen.push(tiefe);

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

    this.baueAtemblumen();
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

    this.baueSaeulen();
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

    this.baueBerge(0, 0);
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
    this.baueSchwaden(this.mobil ? 24 : 40, () => [(r() * 2 - 1) * 34, -40 + r() * 80]);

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

  // ---------- In jedem Bild ----------

  /** Die Fähre schaukelt leicht, und die Fährfrau schaut der Wanderfigur nach. */
  taktFiguren(dt: number, zeit: number, px: number, pz: number, frei: boolean, geht: boolean, stakt: boolean): void {
    const f = this.faehrfrau.gruppe;
    if (frei) {
      const b = this.boot.gruppe;
      b.position.y = WASSER_Y + Math.sin(zeit * 0.9) * 0.02;
      b.rotation.z = Math.sin(zeit * 0.7) * 0.012;
      const dx = px - f.position.x, dz = pz - f.position.z;
      if (Math.hypot(dx, dz) < 9) f.rotation.y = dreheZu(f.rotation.y, Math.atan2(dx, dz), dt * 2.5);
    }
    this.faehrfrau.takt(dt, zeit, geht, stakt);
  }

  protected taktEigen(_dt: number, zeit: number, g: number): void {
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
  }
}
