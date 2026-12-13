import { CONFIG } from './config';
import { toScreen, type Layout } from './layout';

/** DOM overlay: counters, bonus meter, banners, combo, "+N" popups, coins flying into the balance. */
export class Hud {
  private readonly balanceEl = document.getElementById('balance')!;
  private readonly wonEl = document.getElementById('won')!;
  private readonly hintEl = document.getElementById('hint')!;
  private readonly refillEl = document.getElementById('refill') as HTMLButtonElement;
  private readonly loadingEl = document.getElementById('loading')!;
  private readonly meterEl = document.getElementById('meter')!;
  private readonly meterFill = document.getElementById('meter-fill')!;
  private readonly bannerEl = document.getElementById('banner')!;
  private readonly comboEl = document.getElementById('combo')!;
  private readonly boardEl = document.getElementById('board') as HTMLImageElement;
  private flyers = 0;

  /** Loads the cabinet board image; resolves when it can be shown (or failed). */
  loadBoard(): Promise<void> {
    return new Promise(resolve => {
      this.boardEl.onload = () => resolve();
      this.boardEl.onerror = () => resolve();
      const src = `${import.meta.env.BASE_URL}${CONFIG.skin.image}`;
      this.boardEl.src = src;
      (document.getElementById('board-fill') as HTMLImageElement).src = src;
    });
  }

  /** Places the board, the counters (inside the board's frames) and the bonus meter. */
  applyLayout(l: Layout): void {
    const sk = CONFIG.skin;
    const b = this.boardEl.style;
    b.left = `${l.colX}px`;
    b.top = `${l.boardTop}px`;
    b.width = `${l.colW}px`;
    b.height = `${sk.height * l.scale}px`;
    // blurred copy fills the margins beside a narrowed column
    document.getElementById('board-fill')!.style.height = `${sk.height * l.scale}px`;
    const place = (id: string, at: readonly number[], size: number) => {
      const el = document.getElementById(id)!;
      const [x, y] = toScreen(l, at[0], at[1]);
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.fontSize = `${size * l.scale}px`;
    };
    place('coins-label', sk.coinsLabel, sk.labelSize);
    place('won-label', sk.wonLabel, sk.labelSize);
    place('balance', sk.coinsValue, sk.valueSize);
    place('won', sk.wonValue, sk.valueSize);
    const m = sk.meter;
    const [mx, my] = toScreen(l, m.x, m.y);
    Object.assign(this.meterEl.style, {
      left: `${mx}px`, top: `${my}px`, width: `${m.w * l.scale}px`, height: `${m.h * l.scale}px`,
    });
    document.getElementById('meter-label')!.style.fontSize = `${m.h * l.scale * 0.48}px`;
  }

  /** Static twinkling stars over the scene (CSS animation only, no per-frame work). */
  addTwinkles(count: number): void {
    const box = document.getElementById('twinkles')!;
    for (let i = 0; i < count; i++) {
      const el = document.createElement('i');
      el.className = 'tw';
      el.style.left = `${4 + Math.random() * 92}%`;
      el.style.top = `${30 + Math.random() * 68}%`;
      el.style.animationDelay = `${-Math.random() * 2.4}s`;
      el.style.animationDuration = `${1.8 + Math.random() * 1.6}s`;
      box.appendChild(el);
    }
  }

  onRefill(cb: () => void): void {
    const fire = (e: Event) => { e.stopPropagation(); e.preventDefault(); cb(); };
    this.refillEl.addEventListener('pointerdown', fire);
  }

  setBalance(v: number, bump = false): void {
    this.balanceEl.textContent = String(v);
    if (bump) this.bump(this.balanceEl);
    this.refillEl.hidden = v > 0;
  }

  setWon(v: number, bump = false): void {
    this.wonEl.textContent = String(v);
    if (bump) this.bump(this.wonEl);
  }

  setMeter(fraction: number): void {
    const f = Math.max(0, Math.min(1, fraction));
    this.meterFill.style.width = `${f * 100}%`;
    this.meterEl.classList.toggle('full', f >= 1);
  }

  banner(text: string): void {
    this.restart(this.bannerEl, 'show', text);
  }

  combo(n: number): void {
    this.restart(this.comboEl, 'show', `КОМБО ×${n}`);
  }

  hideHint(): void {
    this.hintEl.classList.add('hidden');
  }

  setLoading(text: string): void {
    this.loadingEl.textContent = text;
  }

  loaded(): void {
    this.loadingEl.classList.add('done');
  }

  popup(x: number, y: number, text: string, color?: string, big = false): void {
    const el = document.createElement('div');
    el.className = big ? 'popup big' : 'popup';
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    if (color) el.style.color = color;
    document.body.appendChild(el);
    el.addEventListener('animationend', () => el.remove());
  }

  /**
   * A coin flies from (x, y) into the balance counter; `onArrive` runs when it lands
   * (or at once when too many are already in the air).
   */
  flyToBalance(x: number, y: number, onArrive: () => void): void {
    if (this.flyers >= CONFIG.fx.maxFlyers || !document.body.animate) { onArrive(); return; }
    const r = this.balanceEl.getBoundingClientRect();
    const tx = r.left + r.width / 2;
    const ty = r.top + r.height / 2;
    const el = document.createElement('div');
    el.className = 'fly';
    document.body.appendChild(el);
    this.flyers++;
    const midX = (x + tx) / 2 + (Math.random() - 0.5) * 120;
    const midY = Math.min(y, ty) + (y - ty) * 0.25;
    const anim = el.animate([
      { transform: `translate(${x}px, ${y}px) scale(1)` },
      { transform: `translate(${midX}px, ${midY}px) scale(1.3)`, offset: 0.45 },
      { transform: `translate(${tx}px, ${ty}px) scale(0.6)` },
    ], { duration: 650 + Math.random() * 150, easing: 'cubic-bezier(0.4, 0, 0.7, 1)' });
    anim.onfinish = () => { el.remove(); this.flyers--; onArrive(); };
  }

  private restart(el: HTMLElement, cls: string, text: string): void {
    el.textContent = text;
    el.classList.remove(cls);
    void el.offsetWidth; // restart the animation
    el.classList.add(cls);
  }

  private bump(el: HTMLElement): void {
    this.restart(el, 'bump', el.textContent ?? '');
  }
}
