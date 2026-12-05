// Was alle Landschaften gemeinsam haben: Licht und Stimmung, Himmel und Berge, das Schlafen und Erwachen,
// die Lichtsäulen über den Orten der Stille, die Atemblumen, Nebelschwaden und die Zeiger am Boden.
// Jede Landschaft baut darauf ihr Gelände und das, was in ihr erwachen kann.

import * as THREE from 'three';
import type { Weckbar } from './content';
import type { Ort } from './stufen/typen';
import { u, wachMaterial, eigenMaterial, AUSGABE, ANZAHL_FLECKEN, ANZAHL_LICHTER } from './material';
import { zufall, glatt, klemme, hash2, zittere, scheinTextur } from './geo';
import { WASSER_Y, F, WEISS, HIMMEL_FS, stiel, bluete, type Platz } from './bausteine';

/** Farben und Stärken von Nebel, Sonne und Himmelslicht, jeweils schlafend und erwacht. */
export interface Stimmung {
  nebel: [THREE.Color, THREE.Color];
  dunst: [THREE.Color, THREE.Color];
  sonne: [THREE.Color, THREE.Color];
  himmel: [THREE.Color, THREE.Color];
  boden: [THREE.Color, THREE.Color];
  gegen: [THREE.Color, THREE.Color];
  dichte: [number, number];
  sonneKraft: [number, number];
  schatten: [number, number];
  himmelKraft: [number, number];
  gegenKraft: [number, number];
}

const misch = (a: [number, number], t: number): number => a[0] + (a[1] - a[0]) * t;

/** Ein Berg in der Ferne: Ort, Breite und Höhe */
export type Berg = [number, number, number, number];

/** Die Sonne steht in allen Landschaften gleich, wenn eine Landschaft nichts anderes wünscht. */
const SONNE = new THREE.Vector3(0.42, 0.6, -0.68).normalize();

/** Ein Übergang zu einer anderen Landschaft, zu Fuss: Wer hier steht, kann hinübergehen. */
export interface Uebergang {
  x: number;
  z: number;
  ziel: string;
  text: string;
}

export abstract class Grundwelt {
  scene = new THREE.Scene();
  /** Alles, worauf man tippen kann, um dorthin zu gehen */
  klickbar: THREE.Object3D[] = [];
  /** Baumkronen und grosse Felsen als Säulen: Sie können der Kamera die Sicht nehmen */
  hindernisse: { x: number; z: number; r: number; y0: number; y1: number }[] = [];
  /** So viel Abstand hält der Blick der Kamera zusätzlich von Stämmen und Felsen. */
  kameraRand = 0;
  /** Wie viel von den Nebelschwaden bleibt, wenn das ganze Gebiet erwacht ist */
  protected schwadenRest = 0.3;
  globalZiel = 0;
  /** Geglätteter Wachheitsgrad pro weckbarem Ding, 0 bis 1 */
  wach: Record<string, number> = {};
  schein = scheinTextur();
  atemRing!: THREE.Mesh;
  zielRing!: THREE.Mesh;
  wasserY = WASSER_Y;
  /** Wo man ankommt, wenn man diese Landschaft betritt: Ort, Blickrichtung der Figur und der Kamera */
  ankunft = { x: 0, z: 0, dreh: 0, blick: 0 };
  /** Kamera hinter dem Startbildschirm. schwenk = wie weit sie langsam hin und her gleitet */
  startBlick = { ort: new THREE.Vector3(0, 9, 47), blick: new THREE.Vector3(0, 3, 10), schwenk: 4 };
  /** Wege zu Fuss in andere Landschaften */
  uebergaenge: Uebergang[] = [];
  /** Wie stark der Wind zu hören ist (1 = wie immer) */
  windKraft = 1;
  /** Klänge, die die Landschaft selbst auslöst (ein Stein setzt sich, eine Böe kommt). Das Spiel spielt und leert sie. */
  klaenge: { art: string; laut: number; i?: number }[] = [];

  protected wachZiel: Record<string, number> = {};
  /** Zielwerte der Flecken: [Radius, Stärke] */
  protected fleckZiel: number[][] = [];
  protected sonne!: THREE.DirectionalLight;
  protected himmelLicht!: THREE.HemisphereLight;
  protected gegenLicht!: THREE.DirectionalLight;
  protected himmel!: THREE.Mesh;
  protected gras?: THREE.InstancedMesh;
  protected grasVoll = 0;
  protected marken: { id: string; sprite: THREE.Sprite }[] = [];
  protected ortSaeulen: THREE.Sprite[] = [];
  protected schwaden: { s: THREE.Sprite; x: number; z: number; v: number; g: number }[] = [];
  protected gipfelGlanz?: THREE.Sprite;
  protected blumen!: THREE.InstancedMesh;
  protected blumenStiele!: THREE.InstancedMesh;
  protected blumenAnzahl = 0;
  protected wachsend: { i: number; t: number; x: number; z: number; s: number; r: number }[] = [];
  /** Eigene Texturen, die beim Verlassen freigegeben werden */
  protected texturen: THREE.Texture[] = [];
  protected rnd = zufall(7);
  protected farbe = new THREE.Color();

  constructor(
    protected mobil: boolean,
    protected weckbar: Weckbar[],
    protected orte: Ort[],
    protected stimmung: Stimmung,
  ) {
    for (let i = 0; i < ANZAHL_FLECKEN; i++) {
      const w = weckbar[i];
      const o = orte[i - weckbar.length];
      if (w || o) u.uFlecken.value[i].set(w ? w.x : o.x, w ? w.z : o.z, w ? w.radius : 6, 0);
      else u.uFlecken.value[i].set(0, -9999, 1, 0);
      this.fleckZiel.push([w ? w.radius : o ? 6 : 1, 0]);
    }
    for (const w of weckbar) {
      this.wach[w.id] = 0;
      this.wachZiel[w.id] = 0;
    }
    for (let i = 0; i < ANZAHL_LICHTER; i++) {
      u.uLichter.value[i].set(0, -99, 0, 1);
      u.uLichtFarben.value[i].setRGB(0, 0, 0);
    }
  }

  /** Höhe des Geländes */
  abstract hoehe(x: number, z: number): number;
  /** Ob man an diesem Ort stehen darf */
  abstract begehbar(x: number, z: number): boolean;
  /** Die Figur, der man hier begegnet und mit der man spricht */
  abstract get begegnung(): THREE.Group;
  /** Was jede Landschaft in jedem Bild selbst bewegt. g ist der geglättete Gesamtfortschritt. */
  protected abstract taktEigen(dt: number, zeit: number, g: number): void;
  /**
   * Die Figuren der Landschaft: Sie schauen der Wanderfigur (px, pz) nach, solange frei ist.
   * geht und stakt gelten für die Fährfrau, wenn die Überfahrt sie lenkt.
   */
  abstract taktFiguren(dt: number, zeit: number, px: number, pz: number, frei: boolean, geht: boolean, stakt: boolean): void;

  /** Wie hoch die Kamera an diesem Ort höchstens steigen darf (unter dem Blätterdach) */
  kameraDecke(_x: number, _z: number): number {
    return Infinity;
  }

  /** Lichtband der Körperreise: t von 0 (Scheitel) bis 1 (Füsse), kleiner als 0 = aus. ort = wo die Figur sitzt. */
  koerperLicht(_t: number, _ort: THREE.Vector3, _dt: number): void {}

  /** Höhe von Brücken und Stegen an diesem Ort, sonst -Infinity. */
  protected plattform(_x: number, _z: number): number {
    return -Infinity;
  }

  /** Worauf man an diesem Ort steht: Boden, Brücke oder Steg. */
  bodenHoehe(x: number, z: number): number {
    return Math.max(this.hoehe(x, z), this.plattform(x, z));
  }

  /** Ob an diesem Ort Atemblumen wachsen dürfen */
  blumeMoeglich(x: number, z: number): boolean {
    return this.hoehe(x, z) > this.wasserY + 0.3;
  }

  /** Leuchtende Spur, wo die Figur gegangen ist (nur wo die Landschaft das kennt) */
  fussspur(_x: number, _z: number, _dreh: number): void {}

  /** Die Figur der Landschaft nach n Gesprächen. weich = sie geht oder wandelt sich sichtbar. */
  setzeBegegnung(_n: number, _fertig: boolean, _weich = false): void {}

  /** Wo man ankommt, wenn man aus der Landschaft mit dieser id kommt. null = am üblichen Ort. */
  ankunftVon(_id: string): { x: number; z: number; dreh: number; blick: number } | null {
    return null;
  }

  /**
   * Kamera beim Meditieren an diesem Ort. ziel = wohin sie über die Figur hinweg schaut (null = wie die Kamera gerade steht),
   * abstand und hoehe = wo sie steht, blick = auf welche Höhe über der Figur sie schaut.
   */
  meditationsBlick(_x: number, _z: number): { ziel: [number, number] | null; abstand: number; hoehe: number; blick: number } {
    return { ziel: null, abstand: 9.5, hoehe: 4.4, blick: 1.1 };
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


  /** Wie weit der Blick von a nach b frei ist, als Anteil der Strecke (1 = ganz frei). */
  freieSicht(a: THREE.Vector3, b: THREE.Vector3): number {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const A = dx * dx + dz * dz;
    if (A < 1e-6) return 1;
    let frei = 1;
    for (const h of this.hindernisse) {
      const fx = a.x - h.x, fz = a.z - h.z;
      const r = h.r + this.kameraRand;
      const B = 2 * (fx * dx + fz * dz), C = fx * fx + fz * fz - r * r;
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

  // ---------- Aufbau ----------

  protected baueLicht(mitte: THREE.Vector3, sonne = SONNE): void {
    u.uSonne.value.copy(sonne).normalize();
    this.sonne = new THREE.DirectionalLight(0xffffff, 1);
    this.sonne.position.copy(mitte).addScaledVector(u.uSonne.value, 130);
    this.sonne.target.position.copy(mitte);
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
    if (this.gras) this.gras.count = Math.floor(this.grasVoll * [0.45, 0.75, 1][stufe]);
  }

  /** Farbsaum über dem Horizont, wenn die Landschaft erwacht ist */
  protected himmelRosa = { uRosa: { value: new THREE.Color() }, uRosaKraft: { value: 0 } };
  /** Wie weit die Wolken über den Himmel gezogen sind, über den gewohnten Zug hinaus, und wie weit die Decke bei der Sonne aufreisst */
  protected himmelZug = { uWolkenOrt: { value: new THREE.Vector2() }, uLuecke: { value: 0 } };

  protected baueHimmel(): void {
    const m = eigenMaterial({
      uniforms: { ...this.himmelRosa, ...this.himmelZug },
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

  protected setze(geo: THREE.BufferGeometry, mat: THREE.Material, liste: Platz[], schatten = false): THREE.InstancedMesh {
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
  protected sammle(anzahl: number, fn: () => Platz | null): Platz[] {
    const liste: Platz[] = [];
    for (let i = 0; i < anzahl * 6 && liste.length < anzahl; i++) {
      const o = fn();
      if (o) liste.push(o);
    }
    return liste;
  }

  /** Atemblumen: wachsen bei jeder Meditation dort, wo man sitzt. Sie leuchten von sich aus. */
  protected baueAtemblumen(): void {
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

  blumenFarben = ['#ffd45e', '#ff86a2', '#fff3da', '#c79cff', '#ffa962', '#8fe6cf'];

  blumeDazu(x: number, z: number, farbe: number, wachsen: boolean): void {
    if (this.blumenAnzahl >= 400) return;
    const i = this.blumenAnzahl++;
    const s = 0.8 + ((i * 37) % 10) / 12, rot = i * 2.4;
    this.blumen.setColorAt(i, F(this.blumenFarben[farbe % this.blumenFarben.length]));
    this.blumenStiele.setColorAt(i, WEISS);
    this.setzeBlume(i, x, z, wachsen ? 0.001 : s, rot);
    if (wachsen) this.wachsend.push({ i, t: 0, x, z, s, r: rot });
    this.blumen.count = this.blumenStiele.count = this.blumenAnzahl;
    this.blumen.instanceColor!.needsUpdate = true;
    this.blumenStiele.instanceColor!.needsUpdate = true;
  }

  protected setzeBlume(i: number, x: number, z: number, s: number, rot: number): void {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, this.hoehe(x, z), z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)),
      new THREE.Vector3(s, s, s),
    );
    this.blumen.setMatrixAt(i, m);
    this.blumenStiele.setMatrixAt(i, m);
    this.blumen.instanceMatrix.needsUpdate = true;
    this.blumenStiele.instanceMatrix.needsUpdate = true;
  }

  protected stelle<T extends THREE.Object3D>(ding: T, x: number, z: number, dy = 0, schatten = true): T {
    ding.position.set(x, this.hoehe(x, z) + dy, z);
    if (schatten) {
      ding.traverse((k) => {
        if ((k as THREE.Mesh).isMesh) k.castShadow = k.receiveShadow = true;
      });
    }
    this.scene.add(ding);
    return ding;
  }

  protected glanz(farbe: string, groesse: number, kraft = 1): THREE.Sprite {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.schein, color: F(farbe).multiplyScalar(kraft), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    s.scale.setScalar(groesse);
    return s;
  }

  /** Lichtsäulen zeigen die Orte der Stille von weitem */
  protected baueSaeulen(): void {
    for (const o of this.orte) {
      const s = this.glanz('#ffe6b0', 1, 1.4);
      s.scale.set(2.4, 17, 1);
      s.position.set(o.x, this.hoehe(o.x, o.z) + 7.5, o.z);
      this.scene.add(s);
      this.ortSaeulen.push(s);
    }
  }

  /** Nebelschwaden, die über das schlafende Gebiet ziehen. ort liefert x und z. */
  protected baueSchwaden(n: number, ort: () => [number, number]): void {
    const r = this.rnd;
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.schein, transparent: true, opacity: 0.3, depthWrite: false }));
      const [x, z] = ort();
      const g = 14 + r() * 16;
      s.scale.set(g, g * 0.45, 1);
      s.position.set(x, this.hoehe(x, z) + 1.4 + r() * 2.4, z);
      this.scene.add(s);
      this.schwaden.push({ s, x, z, v: 0.15 + r() * 0.3, g: 0.1 + r() * 0.14 });
    }
  }

  /**
   * Berge rundum. dx und dz verschieben sie, damit von jeder Landschaft aus dieselben Berge stehen.
   * Eine Landschaft kann eigene Berge angeben (der erste ist der Gipfel) und sie tiefer fussen lassen.
   */
  protected baueBerge(dx: number, dz: number, eigene?: Berg[], fuss = -8): void {
    const c = this.farbe;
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
      const unten = F('#3d5547'), stein = F('#667089'), schnee = F('#f6f1e8');
      for (let i = 0; i < gp.count; i++) {
        const t = gp.getY(i) / hoch + 0.5, n = hash2(Math.round(gp.getX(i)) * 0.37 + saat, Math.round(gp.getZ(i)) * 0.37);
        c.copy(unten).lerp(stein, glatt(0.12, 0.34, t + (n - 0.5) * 0.12));
        c.lerp(schnee, glatt(0.5, 0.66, t + (n - 0.5) * 0.2));
        gf.set([c.r, c.g, c.b], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(gf, 3));
      const m = new THREE.Mesh(g, wachMaterial({ vertexColors: true, kantig: true, immer: 1, nebel: gipfel ? 0.42 : 0.62, nebelSchlaf: gipfel ? 0.2 : 1 }));
      m.position.set(x, hoch / 2 + fuss, z);
      this.scene.add(m);
      if (gipfel) {
        this.gipfelGlanz = this.glanz('#ffdc9c', 150, 1.2);
        this.gipfelGlanz.position.set(x, hoch - 6 + fuss, z + 4);
        this.scene.add(this.gipfelGlanz);
      }
    };
    const berge: Berg[] = eigene ?? [
      [26, -430, 165, 200], [-170, -350, 150, 150], [215, -360, 160, 165], [-300, -250, 150, 150], [330, -230, 150, 160],
      [-350, -80, 160, 185], [360, -60, 160, 195], [-340, 100, 150, 180], [345, 120, 150, 175],
      [-230, 260, 160, 180], [240, 270, 155, 170], [-70, 340, 160, 185], [90, 345, 160, 190],
    ];
    berge.forEach(([x, z, b, h], i) => berg(x + dx, z + dz, b, h, i * 3.7 + 1, i === 0));
  }

  protected punkte(anzahl: number, fn: () => [number, number, number], farbe: THREE.Color, groesse: number, weite = 1.6): THREE.Points {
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

  protected baueZeiger(): void {
    const ring = new THREE.RingGeometry(0.972, 1, 96).rotateX(-Math.PI / 2);
    this.atemRing = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.25, 0.7), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false }));
    this.atemRing.renderOrder = 20;
    this.scene.add(this.atemRing);
    this.zielRing = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.36, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3d0', transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
    this.zielRing.renderOrder = 19;
    this.scene.add(this.zielRing);
  }

  // ---------- Zustand ----------

  // ---------- Zustand ----------

  setzeGeweckt(id: string, sofort = false): void {
    const i = this.weckbar.findIndex((w) => w.id === id);
    if (i < 0) return;
    this.wachZiel[id] = 1;
    this.fleckZiel[i][1] = 1;
    if (sofort) {
      this.wach[id] = 1;
      u.uFlecken.value[i].w = 1;
    }
  }

  setzeOrt(i: number, radius: number, staerke: number, sofort = false): void {
    const k = this.weckbar.length + i;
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
    const st = this.stimmung;
    u.uNebelFarbe.value.copy(st.nebel[0]).lerp(st.nebel[1], g);
    u.uNebelSonne.value.copy(st.dunst[0]).lerp(st.dunst[1], g);
    u.uNebelDichte.value = misch(st.dichte, g);
    this.sonne.color.copy(st.sonne[0]).lerp(st.sonne[1], g);
    this.sonne.intensity = misch(st.sonneKraft, g);
    this.sonne.shadow.intensity = misch(st.schatten, g);
    this.himmelLicht.color.copy(st.himmel[0]).lerp(st.himmel[1], g);
    this.himmelLicht.groundColor.copy(st.boden[0]).lerp(st.boden[1], g);
    this.himmelLicht.intensity = misch(st.himmelKraft, g);
    this.gegenLicht.color.copy(st.gegen[0]).lerp(st.gegen[1], g);
    this.gegenLicht.intensity = misch(st.gegenKraft, g);
    this.himmel.position.copy(kamera.position);

    this.taktEigen(dt, zeit, g);

    for (const s of this.schwaden) {
      s.s.position.x = s.x + Math.sin(zeit * 0.05 * s.v * 6 + s.z) * 5;
      const a = this.wachAn(s.s.position.x, s.z);
      s.s.material.opacity = s.g * (1 - a) * (1 - g * (1 - this.schwadenRest));
      s.s.material.color.copy(u.uNebelFarbe.value).multiplyScalar(1.15);
    }

    // Marken und Lichtsäulen
    const w = this.wach;
    for (const m of this.marken) {
      const a = 1 - glatt(0, 0.3, this.wachZiel[m.id] ? Math.max(w[m.id], 0.31) : 0);
      m.sprite.visible = a > 0.01;
      m.sprite.material.opacity = a * (0.6 + 0.3 * Math.sin(zeit * 2 + m.sprite.position.x));
      m.sprite.scale.setScalar(1.5 + Math.sin(zeit * 1.3 + m.sprite.position.z) * 0.25);
    }
    this.ortSaeulen.forEach((s, i) => {
      const b = this.orte[i].braucht;
      s.material.opacity = (b && !this.wachZiel[b] ? 0 : 1) * (0.26 + 0.1 * Math.sin(zeit * 0.8 + i * 2));
    });
    if (this.gipfelGlanz) this.gipfelGlanz.material.opacity = 0.12 + 0.5 * g;

    // Wachsende Atemblumen
    for (let i = this.wachsend.length - 1; i >= 0; i--) {
      const f = this.wachsend[i];
      f.t = Math.min(1, f.t + dt / 3.5);
      const e = 1 - Math.pow(1 - f.t, 3);
      this.setzeBlume(f.i, f.x, f.z, Math.max(0.001, f.s * e), f.r);
      if (f.t >= 1) this.wachsend.splice(i, 1);
    }
  }

  /** Gibt alles frei, was diese Landschaft auf der Grafikkarte belegt. */
  entsorge(): void {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      if (!(o as THREE.Sprite).isSprite) m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mat of mats) mat.dispose();
    });
    for (const t of this.texturen) t.dispose();
    this.sonne.shadow.dispose();
    this.scene.clear();
  }
}
