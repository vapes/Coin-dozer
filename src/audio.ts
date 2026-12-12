import { CONFIG } from './config';

/** Synthesized coin sounds (no audio files). The context starts on the first tap (mobile autoplay rules). */
export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private last = 0;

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

  /** Short rising chime when coins fall off the front edge. */
  win(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    [1320, 1760, 2640].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const s = t + i * 0.05;
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(0.18, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.25);
      osc.connect(g).connect(this.master!);
      osc.start(s);
      osc.stop(s + 0.3);
    });
  }
}
