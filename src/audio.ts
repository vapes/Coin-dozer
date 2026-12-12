import { CONFIG } from './config';

/** Synthesized coin sounds (no audio files). The context starts on the first tap (mobile autoplay rules). */
export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private last = 0;
  private lastWin = 0;

  unlock(): void {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = CONFIG.sound.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** Metallic clink; `strength` 0..1 scales loudness. Throttled so piles do not roar. */
  clink(strength: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || ctx.state !== 'running') return;
    const now = performance.now();
    if (now - this.last < CONFIG.sound.minGapMs) return;
    this.last = now;
    const t = ctx.currentTime;
    const base = 2600 + Math.random() * 1400;
    const vol = 0.08 + 0.3 * Math.min(1, strength);
    for (const [mul, amp, decay] of [[1, 1, 0.12], [1.48, 0.6, 0.09], [2.07, 0.35, 0.06]] as const) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = base * mul;
      g.gain.setValueAtTime(vol * amp, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + decay + 0.02);
    }
  }

  /** Short rising chime when a coin falls off the front edge; pitch climbs with the combo. */
  win(combo = 0): void {
    const now = performance.now();
    if (now - this.lastWin < 60) return;
    this.lastWin = now;
    const up = Math.pow(2, Math.min(combo, 12) / 12);
    this.arp([1320 * up, 1760 * up, 2640 * up], 'triangle', 0.05, 0.18, 0.25);
  }

  /** Prize fanfare (also used when a bonus starts). */
  fanfare(): void {
    this.arp([523, 659, 784, 1047, 1319, 1568], 'square', 0.07, 0.09, 0.35);
  }

  private arp(freqs: number[], type: OscillatorType, step: number, vol: number, len: number): void {
    const ctx = this.ctx;
    const out = this.master;
    if (!ctx || !out || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.value = f;
      const s = t + i * step;
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(vol, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, s + len);
      osc.connect(g).connect(out);
      osc.start(s);
      osc.stop(s + len + 0.05);
    });
  }
}
