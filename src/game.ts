import * as THREE from 'three';
import { Sound } from './audio';
import { BONUS_NAMES, BonusDirector, type BonusId } from './bonus';
import { CONFIG } from './config';
import { Hud } from './hud';
import { PRIZE_IDS, randomPrize, type KindId } from './kinds';
import { Physics } from './physics';
import { Pieces } from './pieces';
import { Rewards } from './rewards';
import { Stage } from './scene';
import { Sparks } from './sparks';
import { loadState, saveState } from './storage';

/** Composition root: physics + rendering + input + score + bonuses. */
export class Game {
  private readonly pieces: Pieces;
  private readonly sound = new Sound();
  private readonly sparks: Sparks;
  private readonly bonus: BonusDirector;
  private readonly rewards: Rewards;
  private readonly marker: THREE.Mesh;
  private balance: number = CONFIG.start.balance;
  private won = 0;
  private dropped = 0;
  private acc = 0;
  private lastFrame = 0;
  private lastDrop = 0;
  private lastSave = 0;
  private markerX = 0;
  private markerFlash = 0;

  constructor(private readonly stage: Stage, private readonly physics: Physics, private readonly hud: Hud) {
    this.pieces = new Pieces(physics, stage.scene);
    this.sparks = new Sparks(stage.scene);
    this.bonus = new BonusDirector({
      dropFree: (kind, x) => { this.pieces.drop(kind, x); },
      setBoost: on => physics.setBoost(on),
      started: id => this.onBonus(id),
      meter: f => hud.setMeter(f),
    });
    this.rewards = new Rewards({
      stage, hud, sound: this.sound, sparks: this.sparks, bonus: this.bonus,
      credit: v => this.credit(v),
    });
    this.marker = this.makeMarker();
  }

  /** Restores the saved table or builds a fresh one and lets it settle. */
  start(): void {
    const saved = loadState();
    if (saved && Object.values(saved.pieces).some(p => p && p.length > 0)) {
      this.balance = saved.balance;
      this.won = saved.won;
      this.dropped = saved.dropped ?? 0;
      this.pieces.load(saved.pieces);
      this.bonus.meter = saved.meter ?? 0;
      this.settle(30);
    } else {
      const prizes: KindId[] = Array.from({ length: CONFIG.prizes.startCount }, (_, i) => PRIZE_IDS[i % 2]);
      this.pieces.scatter(CONFIG.start.tableCoins, prizes);
      this.settle(CONFIG.start.settleSteps);
      this.bonus.meter = 0;
    }
    this.hud.setBalance(this.balance);
    this.hud.setWon(this.won);
    this.hud.onRefill(() => this.refill());
    this.bindInput();
    window.addEventListener('resize', () => this.stage.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    window.addEventListener('pagehide', () => this.save());
    if (import.meta.env.DEV) this.exposeQaHooks();
    this.lastFrame = performance.now();
    requestAnimationFrame(this.frame);
  }

  private settle(steps: number): void {
    for (let i = 0; i < steps; i++) this.physics.step();
    this.pieces.collectFallen(() => {}); // pushed off while settling: not the player's
    this.pieces.sync();
  }

  private bindInput(): void {
    this.stage.renderer.domElement.addEventListener('pointerdown', e => {
      e.preventDefault();
      this.sound.unlock();
      this.dropAtScreenX(e.clientX);
    });
    window.addEventListener('keydown', e => {
      if (e.code === 'Space') { this.sound.unlock(); this.dropAt(this.markerX); }
    });
  }

  /** Maps a tap to table x so the coin falls right under the finger (projected drop line). */
  private dropAtScreenX(clientX: number): void {
    const { y, z, edgeMargin } = CONFIG.drop;
    const lim = CONFIG.table.halfWidth - edgeMargin;
    const a = new THREE.Vector3(-lim, y, z).project(this.stage.camera);
    const b = new THREE.Vector3(lim, y, z).project(this.stage.camera);
    const ndc = (clientX / window.innerWidth) * 2 - 1;
    const f = THREE.MathUtils.clamp((ndc - a.x) / (b.x - a.x), 0, 1);
    this.dropAt(-lim + f * 2 * lim);
  }

  dropAt(x: number): boolean {
    const now = performance.now();
    if (this.balance <= 0 || this.pieces.full('coin') || now - this.lastDrop < CONFIG.drop.cooldownMs) return false;
    this.lastDrop = now;
    this.balance--;
    this.hud.setBalance(this.balance);
    this.hud.hideHint();
    this.pieces.drop('coin', x);
    this.markerX = x;
    this.markerFlash = 1;
    this.dropped++;
    const pz = CONFIG.prizes;
    if (this.dropped % pz.everyCoins === 0 && this.pieces.prizeCount < pz.maxOnTable) {
      this.pieces.drop(randomPrize(), Pieces.randomDropX());
    }
    return true;
  }

  private credit(v: number): void {
    this.balance += v;
    this.won += v;
    this.hud.setBalance(this.balance, true);
    this.hud.setWon(this.won, true);
  }

  private onBonus(id: BonusId): void {
    this.hud.banner(BONUS_NAMES[id]);
    this.sound.fanfare();
    this.stage.shake(CONFIG.fx.shake * 2);
  }

  private refill(): void {
    this.sound.unlock();
    this.balance += CONFIG.start.refill;
    this.hud.setBalance(this.balance, true);
  }

  private readonly frame = (now: number): void => {
    const p = CONFIG.physics;
    const dt = Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.acc += dt;
    let steps = 0;
    while (this.acc >= p.timestep && steps < p.maxStepsPerFrame) {
      this.physics.step(force => this.sound.clink(force / (CONFIG.sound.forceThreshold * 8)));
      this.acc -= p.timestep;
      steps++;
    }
    if (steps === p.maxStepsPerFrame) this.acc = 0; // slow device: drop the backlog instead of spiralling

    this.pieces.collectFallen((kind, won, pos) => this.rewards.onExit(kind, won, pos));
    this.bonus.update(now);
    this.pieces.sync();
    const pp = this.physics.pusherPosition;
    this.stage.pusher.position.set(pp.x, pp.y, pp.z);
    this.sparks.update(dt);
    this.updateMarker(dt);
    this.stage.update(dt);
    this.stage.render();

    if (now - this.lastSave > CONFIG.saveEveryMs) { this.lastSave = now; this.save(); }
    requestAnimationFrame(this.frame);
  };

  private makeMarker(): THREE.Mesh {
    const c = CONFIG.coin;
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(c.radius, c.radius, c.halfThickness * 2, 32),
      new THREE.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: 0.25, depthWrite: false }),
    );
    mesh.position.set(0, CONFIG.drop.y, CONFIG.drop.z);
    this.stage.scene.add(mesh);
    return mesh;
  }

  private updateMarker(dt: number): void {
    this.markerFlash = Math.max(0, this.markerFlash - dt * 3);
    this.marker.position.x += (this.markerX - this.marker.position.x) * Math.min(1, dt * 12);
    (this.marker.material as THREE.MeshBasicMaterial).opacity = 0.18 + 0.4 * this.markerFlash;
    this.marker.visible = this.balance > 0;
  }

  private save(): void {
    saveState({
      balance: this.balance, won: this.won, dropped: this.dropped,
      meter: this.bonus.meter, pieces: this.pieces.save(),
    });
  }

  private exposeQaHooks(): void {
    (window as unknown as Record<string, unknown>).__dozer = {
      drop: (x = 0) => this.dropAt(x),
      prize: (kind: KindId = 'chest', x = 0) => this.pieces.drop(kind, x),
      bonus: (id?: BonusId) => this.bonus.trigger(id),
      state: () => ({
        balance: this.balance, won: this.won, meter: this.bonus.meter, bonus: this.bonus.running,
        coins: this.pieces.count('coin'), prizes: this.pieces.prizeCount,
      }),
    };
  }
}
