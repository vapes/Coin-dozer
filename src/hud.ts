import { CONFIG } from './config';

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
  private flyers = 0;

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
