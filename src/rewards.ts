import * as THREE from 'three';
import type { Sound } from './audio';
import type { BonusDirector } from './bonus';
import { CONFIG } from './config';
import type { Hud } from './hud';
import type { PieceKind } from './kinds';
import type { Stage } from './scene';
import type { Sparks } from './sparks';

interface Deps {
  stage: Stage;
  hud: Hud;
  sound: Sound;
  sparks: Sparks;
  bonus: BonusDirector;
  /** Adds value to the balance and the won counter. */
  credit(value: number): void;
}

/** Everything that happens when a piece falls off the front edge: score, combo, effects, bonus meter. */
export class Rewards {
  private combo = 0;
  private lastWinAt = -Infinity;

  constructor(private readonly d: Deps) {}

  onExit(kind: PieceKind, won: boolean, pos: THREE.Vector3): void {
    if (!won) return;
    const { stage, hud, sound, sparks, bonus } = this.d;
    const fx = CONFIG.fx;
    const now = performance.now();
    this.combo = now - this.lastWinAt < fx.comboWindowMs ? this.combo + 1 : 1;
    this.lastWinAt = now;

    const s = pos.clone().project(stage.camera);
    const sx = ((s.x + 1) / 2) * window.innerWidth;
    const sy = ((1 - s.y) / 2) * window.innerHeight;
    const isCoin = kind.id === 'coin';
    sparks.burst(pos, kind.color, isCoin ? 6 : 36);

    if (isCoin) {
      hud.flyToBalance(sx, Math.min(sy, window.innerHeight - 30), () => this.d.credit(kind.value));
      sound.win(this.combo);
    } else {
      this.d.credit(kind.value);
      hud.popup(sx, Math.min(sy, window.innerHeight - 60) - 30, `+${kind.value}`, kind.color, true);
      sound.fanfare();
      stage.shake(fx.shake * 2.5);
      navigator.vibrate?.([20, 40, 20]);
      if (kind.bonus) bonus.trigger();
    }

    if (this.combo >= fx.comboMin) {
      hud.combo(this.combo);
      stage.shake(fx.shake * Math.min(2, this.combo / fx.comboMin));
    }
    bonus.addWin(kind.value);
  }
}
