// Klangwelt, vollständig im Browser erzeugt: Wind, Grundton, Klangschichten, Gong.

const SCHICHT_TOENE = [293.66, 369.99, 440.0, 493.88, 587.33, 739.99, 880.0, 1174.66];

export class Klang {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private umgebung!: GainNode;
  private schichten = new Map<string, GainNode>();
  private wasser: GainNode | null = null;
  private vogelTimer = 0;
  private voegel = false;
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

    // Wind: gefiltertes Rauschen mit langsamer Bewegung
    const wind = this.rauschen();
    const tief = ctx.createBiquadFilter();
    tief.type = 'lowpass';
    tief.frequency.value = 420;
    const wg = ctx.createGain();
    wg.gain.value = 0.09;
    wind.connect(tief).connect(wg).connect(this.umgebung);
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

  private lfo(frequenz: number, tiefe: number, ziel: AudioParam): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.value = frequenz;
    const g = ctx.createGain();
    g.gain.value = tiefe;
    o.connect(g).connect(ziel);
    o.start();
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
    o.connect(g).connect(this.umgebung);
    o.start();
    this.lfo(0.04 + index * 0.013, ziel * 0.8, g.gain);
    this.schichten.set(id, g);
    if (id === 'bach' && !this.wasser) {
      const r = this.rauschen();
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1500;
      band.Q.value = 0.6;
      const wg = (this.wasser = ctx.createGain());
      wg.gain.value = 0;
      wg.gain.setTargetAtTime(0.035, ctx.currentTime, 3);
      r.connect(band).connect(wg).connect(this.umgebung);
      this.lfo(0.3, 0.012, wg.gain);
    }
    if (id === 'hain') this.voegel = true;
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
    if (!this.ctx || !this.voegel) return;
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
      o.connect(g).connect(this.umgebung);
      o.start(t);
      o.stop(t + 0.16);
      t += 0.17;
    }
  }
}
