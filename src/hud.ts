/** DOM overlay: balance, won counter, hint, refill button, "+1" popups. */
export class Hud {
  private readonly balanceEl = document.getElementById('balance')!;
  private readonly wonEl = document.getElementById('won')!;
  private readonly hintEl = document.getElementById('hint')!;
  private readonly refillEl = document.getElementById('refill') as HTMLButtonElement;
  private readonly loadingEl = document.getElementById('loading')!;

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

  hideHint(): void {
    this.hintEl.classList.add('hidden');
  }

  setLoading(text: string): void {
    this.loadingEl.textContent = text;
  }

  loaded(): void {
    this.loadingEl.classList.add('done');
  }

  popup(x: number, y: number, text: string): void {
    const el = document.createElement('div');
    el.className = 'popup';
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    document.body.appendChild(el);
    el.addEventListener('animationend', () => el.remove());
  }

  private bump(el: HTMLElement): void {
    el.classList.remove('bump');
    void el.offsetWidth; // restart the animation
    el.classList.add('bump');
  }
}
