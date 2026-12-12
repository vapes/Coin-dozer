import { CONFIG } from './config';
import { randomPrize, type KindId } from './kinds';
import { Pieces } from './pieces';

export type BonusId = 'rain' | 'turbo' | 'prizes';
const BONUS_IDS: BonusId[] = ['rain', 'turbo', 'prizes'];

export const BONUS_NAMES: Record<BonusId, string> = {
  rain: 'МОНЕТНЫЙ ДОЖДЬ!',
  turbo: 'ТУРБО-ТОЛКАТЕЛЬ!',
  prizes: 'ПРИЗОВОЙ ДОЖДЬ!',
};

/** What the bonus director may do to the game. */
export interface BonusHooks {
  /** Drops a piece without charging the player. */
  dropFree(kind: KindId, x: number): void;
  setBoost(on: boolean): void;
  started(id: BonusId): void;
  meter(fraction: number): void;
}

interface Active {
  id: BonusId;
  until: number;
  drops: { at: number; kind: KindId }[];
}

/**
 * Bonus meter + bonus events. Won value fills the meter; a full meter (or a chest
 * falling off the edge) queues a random bonus. Bonuses run one at a time.
 */
export class BonusDirector {
  private meterValue = 0;
  private readonly queue: BonusId[] = [];
  private active: Active | null = null;
  private readyAt = 0;

  constructor(private readonly hooks: BonusHooks) {}

  get meter(): number {
    return this.meterValue;
  }

  set meter(v: number) {
    this.meterValue = Math.max(0, v);
    this.hooks.meter(this.meterValue / CONFIG.bonus.meterGoal);
  }

  get running(): BonusId | null {
    return this.active?.id ?? null;
  }

  addWin(value: number): void {
    const goal = CONFIG.bonus.meterGoal;
    let v = this.meterValue + value;
    while (v >= goal) {
      v -= goal;
      this.trigger();
    }
    this.meter = v;
  }

  trigger(id?: BonusId): void {
    this.queue.push(id ?? BONUS_IDS[Math.floor(Math.random() * BONUS_IDS.length)]);
  }

  update(now: number): void {
    if (!this.active) {
      if (this.queue.length > 0 && now >= this.readyAt) this.start(this.queue.shift()!, now);
      return;
    }
    const a = this.active;
    while (a.drops.length > 0 && a.drops[0].at <= now) {
      this.hooks.dropFree(a.drops.shift()!.kind, Pieces.randomDropX());
    }
    if (a.drops.length === 0 && now >= a.until) {
      if (a.id === 'turbo') this.hooks.setBoost(false);
      this.active = null;
      this.readyAt = now + 600;
    }
  }

  private start(id: BonusId, now: number): void {
    const b = CONFIG.bonus;
    const drops: Active['drops'] = [];
    const spread = (kind: KindId, n: number, ms: number) => {
      for (let i = 0; i < n; i++) drops.push({ at: now + 500 + (ms * i) / n, kind });
    };
    let until = now;
    if (id === 'rain') spread('coin', b.rain.coins, b.rain.durationMs);
    if (id === 'prizes') {
      spread('coin', b.prizeRain.coins, b.prizeRain.durationMs);
      for (let i = 0; i < b.prizeRain.prizes; i++) {
        drops.push({ at: now + 500 + (b.prizeRain.durationMs * (i + 0.5)) / b.prizeRain.prizes, kind: randomPrize() });
      }
    }
    if (id === 'turbo') {
      until = now + b.turbo.durationMs;
      this.hooks.setBoost(true);
    }
    drops.sort((p, q) => p.at - q.at);
    this.active = { id, until, drops };
    this.hooks.started(id);
  }
}
