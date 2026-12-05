// Klangwelt, vollständig im Browser erzeugt: Wind, Grundton, Klangschichten, Gong.
// Jede Landschaft legt ihre Schichten auf eine eigene Spur. Beim Wechsel verklingt diese Spur, und eine neue beginnt.

const SCHICHT_TOENE = [293.66, 369.99, 440.0, 493.88, 587.33, 739.99, 880.0, 1174.66];
/** Die Klanghölzer im Flüsterwald: fünf Töne ohne Halbtonschritte */
const HOLZ_TOENE = [392.0, 440.0, 523.25, 587.33, 659.25];
/** Welche Dinge zusätzlich zu ihrem Ton etwas Eigenes hören lassen */
const WASSER = new Set(['bach', 'steg', 'wasser']);
const VOEGEL = new Set(['hain', 'voegel', 'wolkenluecke']);

export class Klang {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private umgebung!: GainNode;
  /** Wie stark der Wind gerade weht. Die Landschaft kann ihn abschwächen. */
  private windStaerke!: GainNode;
  private windZiel = 1;
  /** Die Spur der aktuellen Landschaft */
  private lage!: GainNode;
  private schichten = new Map<string, GainNode>();
  private quellen: AudioScheduledSourceNode[] = [];
  private wasser = false;
  private vogelTimer = 0;
  private voegel = false;
  private holzTimer = 0;
  private holz = false;
  private klapperTimer = 0;
  private klappern = false;
  an = true;

  start(an: boolean): void {
    this.an = an;
    if (this.ctx) return;
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = an ? 0.9 : 0;
    this.master.connect(ctx.destination);
    this.umgebung = ctx.createGain();
    this.umgebung.gain.value = 1;
    this.umgebung.connect(this.master);
    this.lage = ctx.createGain();
    this.lage.connect(this.umgebung);

    // Wind: gefiltertes Rauschen mit langsamer Bewegung
    const wind = this.rauschen();
    const tief = ctx.createBiquadFilter();
    tief.type = 'lowpass';
    tief.frequency.value = 420;
    const wg = ctx.createGain();
    wg.gain.value = 0.09;
    this.windStaerke = ctx.createGain();
    this.windStaerke.gain.value = this.windZiel;
    wind.connect(tief).connect(wg).connect(this.windStaerke).connect(this.umgebung);
    this.lfo(0.07, 0.04, wg.gain);
    this.lfo(0.05, 160, tief.frequency);

    // Grundton
    for (const [f, g] of [
      [146.83, 0.035],
      [220.0, 0.02],
    ]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const gg = ctx.createGain();
      gg.gain.value = g;
      o.connect(gg).connect(this.umgebung);
      o.start();
      this.lfo(0.05 + Math.random() * 0.05, g * 0.5, gg.gain);
    }
  }

  /** Beim Wechsel der Landschaft verklingen ihre Schichten. */
  leere(): void {
    this.schichten.clear();
    this.wasser = this.voegel = this.holz = this.klappern = false;
    if (!this.ctx) return;
    const ctx = this.ctx, alt = this.lage, quellen = this.quellen;
    alt.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    setTimeout(() => {
      for (const q of quellen) {
        try {
          q.stop();
        } catch {
          /* schon beendet */
        }
      }
      alt.disconnect();
    }, 3000);
    this.quellen = [];
    this.lage = ctx.createGain();
    this.lage.connect(this.umgebung);
    this.wind(1);
  }

  /** Der Wind wird stärker oder legt sich, langsam. */
  wind(kraft: number): void {
    if (Math.abs(kraft - this.windZiel) < 0.02) return;
    this.windZiel = kraft;
    if (!this.ctx) return;
    this.windStaerke.gain.setTargetAtTime(kraft, this.ctx.currentTime, 2);
  }

  private rauschen(): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const puffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = puffer.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) {
      b = 0.97 * b + 0.03 * (Math.random() * 2 - 1);
      d[i] = b * 6;
    }
    const q = ctx.createBufferSource();
    q.buffer = puffer;
    q.loop = true;
    q.start();
    return q;
  }

  private lfo(frequenz: number, tiefe: number, ziel: AudioParam): OscillatorNode {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.value = frequenz;
    const g = ctx.createGain();
    g.gain.value = tiefe;
    o.connect(g).connect(ziel);
    o.start();
    return o;
  }

  /** Gefiltertes Rauschen auf der Spur der Landschaft, das langsam einblendet. */
  private rauschSchicht(typ: BiquadFilterType, frequenz: number, q: number, laut: number, welle: number, sofort: boolean): void {
    const ctx = this.ctx!;
    const r = this.rauschen();
    const f = ctx.createBiquadFilter();
    f.type = typ;
    f.frequency.value = frequenz;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(laut, ctx.currentTime, sofort ? 0.5 : 3);
    r.connect(f).connect(g).connect(this.lage);
    this.quellen.push(r, this.lfo(welle, laut * 0.45, g.gain));
  }

  setzeTon(an: boolean): void {
    this.an = an;
    if (!this.ctx) return;
    this.ctx.resume();
    this.master.gain.setTargetAtTime(an ? 0.9 : 0, this.ctx.currentTime, 0.2);
  }

  /** Jedes geweckte Element fügt eine Klangschicht hinzu. */
  schicht(id: string, index: number, sofort = false): void {
    if (!this.ctx || this.schichten.has(id)) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = SCHICHT_TOENE[index % SCHICHT_TOENE.length];
    const g = ctx.createGain();
    g.gain.value = 0;
    const ziel = 0.011 - index * 0.0007;
    g.gain.setTargetAtTime(ziel, ctx.currentTime, sofort ? 0.5 : 3);
    o.connect(g).connect(this.lage);
    o.start();
    this.quellen.push(o, this.lfo(0.04 + index * 0.013, ziel * 0.8, g.gain));
    this.schichten.set(id, g);
    if (WASSER.has(id) && !this.wasser) {
      this.wasser = true;
      this.rauschSchicht('bandpass', 1500, 0.6, 0.035, 0.3, sofort);
    }
    if (VOEGEL.has(id)) this.voegel = true;
    // Laub rauscht hoch oben in den Kronen
    if (id === 'kronen') this.rauschSchicht('bandpass', 2600, 0.45, 0.022, 0.11, sofort);
    if (id === 'klang') this.holz = true;
    // Hohes Gras rauscht weich, die Windräder klappern ab und zu
    if (id === 'graeser') this.rauschSchicht('bandpass', 2100, 0.5, 0.02, 0.13, sofort);
    if (id === 'windraeder') this.klappern = true;
    // Schilf raschelt fein und hoch
    if (id === 'schilf') this.rauschSchicht('bandpass', 3800, 0.7, 0.012, 0.17, sofort);
    // Der Spiegel klingt wie Glas, sehr leise und hoch
    if (id === 'spiegel') {
      for (const [f, laut] of [[1174.66, 0.006], [1760.0, 0.004], [2349.32, 0.0025]]) {
        const m = ctx.createOscillator();
        m.type = 'sine';
        m.frequency.value = f;
        const mg = ctx.createGain();
        mg.gain.value = 0;
        mg.gain.setTargetAtTime(laut, ctx.currentTime, sofort ? 0.5 : 4);
        m.connect(mg).connect(this.lage);
        m.start();
        this.quellen.push(m, this.lfo(0.021 + f * 0.00002, laut * 0.9, mg.gain));
      }
    }
    // Der Mutterbaum trägt einen tiefen, warmen Grundton
    if (id === 'mutter') {
      for (const [f, laut] of [[73.42, 0.05], [110.0, 0.022], [146.83, 0.012]]) {
        const m = ctx.createOscillator();
        m.type = 'sine';
        m.frequency.value = f;
        const mg = ctx.createGain();
        mg.gain.value = 0;
        mg.gain.setTargetAtTime(laut, ctx.currentTime, sofort ? 0.5 : 4);
        m.connect(mg).connect(this.lage);
        m.start();
        this.quellen.push(m, this.lfo(0.031 + f * 0.0002, laut * 0.5, mg.gain));
      }
    }
  }

  /** Ein weicher Holzton. stufe wählt den Ton aus der Fünftonreihe. */
  holzton(stufe: number, laut = 1, verzoegerung = 0): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + verzoegerung;
    const f = HOLZ_TOENE[((stufe % 5) + 5) % 5] * (stufe >= 5 ? 2 : 1);
    for (const [v, g, dauer] of [[1, 0.05, 1.1], [2.42, 0.018, 0.35], [4.1, 0.007, 0.15]]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * v;
      const gg = ctx.createGain();
      gg.gain.setValueAtTime(0, t);
      gg.gain.linearRampToValueAtTime(g * laut, t + 0.006);
      gg.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
      o.connect(gg).connect(this.lage);
      o.start(t);
      o.stop(t + dauer + 0.05);
    }
  }

  /** Ein Stein setzt sich: dumpfer, kurzer Schlag. i verändert die Tonhöhe ein wenig. */
  stein(laut = 1, i = 0): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    const f = 120 + ((i * 37) % 5) * 9;
    o.frequency.setValueAtTime(f * 1.6, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.09 * laut, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    o.connect(g).connect(this.lage);
    o.start(t);
    o.stop(t + 0.5);
    // Etwas Knirschen von Kies
    const puffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
    const d = puffer.getChannelData(0);
    for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / d.length, 3);
    const r = ctx.createBufferSource();
    r.buffer = puffer;
    const tief = ctx.createBiquadFilter();
    tief.type = 'lowpass';
    tief.frequency.value = 900;
    const rg = ctx.createGain();
    rg.gain.value = 0.05 * laut;
    r.connect(tief).connect(rg).connect(this.lage);
    r.start(t);
  }

  /** Eine Böe streicht vorbei: Rauschen, das anschwillt, hell wird und wieder abklingt. */
  boe(laut = 1): void {
    if (!this.ctx || laut < 0.02) return;
    const ctx = this.ctx;
    const t = ctx.currentTime, dauer = 3.2;
    const puffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dauer), ctx.sampleRate);
    const d = puffer.getChannelData(0);
    let b = 0;
    for (let k = 0; k < d.length; k++) {
      b = 0.9 * b + 0.1 * (Math.random() * 2 - 1);
      d[k] = b * 3;
    }
    const r = ctx.createBufferSource();
    r.buffer = puffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 0.8;
    f.frequency.setValueAtTime(260, t);
    f.frequency.exponentialRampToValueAtTime(820 + 300 * Math.random(), t + 0.7);
    f.frequency.exponentialRampToValueAtTime(300, t + dauer);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.11 * laut, t + 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    r.connect(f).connect(g).connect(this.umgebung);
    r.start(t);
    r.stop(t + dauer);
  }

  /** Ein Windrad klappert: ein paar schnelle, trockene Schläge, die leiser werden. */
  private klapper(): void {
    const ctx = this.ctx!;
    let t = ctx.currentTime;
    const n = 5 + Math.floor(Math.random() * 6), f = 1700 + Math.random() * 700;
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f * (1 + (i % 2) * 0.06);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.012 * (1 - i / n), t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      o.connect(g).connect(this.lage);
      o.start(t);
      o.stop(t + 0.05);
      t += 0.07 + i * 0.012;
    }
  }

  /** Eine Wolke löst sich auf: ein heller, weicher Doppelton. */
  loesen(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const grund = [1318.5, 1567.98, 1760][Math.floor(Math.random() * 3)];
    [grund, grund * 1.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      const t0 = t + i * 0.18;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.022, t0 + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.8);
      o.connect(g).connect(this.master);
      o.start(t0);
      o.stop(t0 + 3);
    });
  }

  /** Während der Meditation tritt die Umgebung zurück. */
  ruhe(anteil: number): void {
    if (!this.ctx) return;
    this.umgebung.gain.setTargetAtTime(anteil, this.ctx.currentTime, 1.5);
  }

  gong(lautstaerke = 1): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    ctx.resume();
    const t = ctx.currentTime;
    const teil: [number, number, number][] = [
      [1, 0.5, 7],
      [2.01, 0.25, 5],
      [2.76, 0.18, 4],
      [4.07, 0.1, 2.5],
      [5.42, 0.06, 1.6],
    ];
    for (const [v, g, dauer] of teil) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = 174 * v;
      const gg = ctx.createGain();
      gg.gain.setValueAtTime(0, t);
      gg.gain.linearRampToValueAtTime(g * 0.5 * lautstaerke, t + 0.012);
      gg.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
      o.connect(gg).connect(this.master);
      o.start(t);
      o.stop(t + dauer + 0.1);
    }
  }

  klingen(hoehe = 1): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    [880, 1318.5, 1760].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * hoehe;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t + i * 0.12);
      g.gain.linearRampToValueAtTime(0.07, t + i * 0.12 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 2.2);
      o.connect(g).connect(this.master);
      o.start(t + i * 0.12);
      o.stop(t + i * 0.12 + 2.4);
    });
  }

  /** Leiser Ton, wenn beim Atmen eine Blume wächst. */
  hauch(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = [587.33, 659.25, 739.99, 880][Math.floor(Math.random() * 4)];
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.03, t + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 3.2);
  }

  takt(dt: number): void {
    if (!this.ctx) return;
    if (this.klappern) {
      this.klapperTimer -= dt;
      if (this.klapperTimer <= 0) {
        this.klapperTimer = 3 + Math.random() * 6;
        this.klapper();
      }
    }
    if (this.holz) {
      this.holzTimer -= dt;
      if (this.holzTimer <= 0) {
        // Ein paar Hölzer schlagen aneinander, dann ist wieder Ruhe
        this.holzTimer = 4 + Math.random() * 7;
        const n = 1 + Math.floor(Math.random() * 3);
        let s = Math.floor(Math.random() * 5);
        for (let i = 0; i < n; i++) {
          this.holzton(s, 0.7 + Math.random() * 0.3, i * (0.35 + Math.random() * 0.4));
          s += Math.random() < 0.5 ? 1 : -1;
        }
      }
    }
    if (!this.voegel) return;
    this.vogelTimer -= dt;
    if (this.vogelTimer > 0) return;
    this.vogelTimer = 4 + Math.random() * 9;
    const ctx = this.ctx;
    let t = ctx.currentTime;
    const n = 2 + Math.floor(Math.random() * 3);
    const basis = 2200 + Math.random() * 1400;
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(basis, t);
      o.frequency.exponentialRampToValueAtTime(basis * (1.15 + Math.random() * 0.3), t + 0.09);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.018, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o.connect(g).connect(this.lage);
      o.start(t);
      o.stop(t + 0.16);
      t += 0.17;
    }
  }
}
