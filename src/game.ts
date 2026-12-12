import * as THREE from 'three';
import { Sound } from './audio';
import { Coins } from './coins';
import { CONFIG } from './config';
import { Hud } from './hud';
import { Physics } from './physics';
import { Stage } from './scene';
import { loadState, saveState } from './storage';

/** Composition root: physics + rendering + input + score. */
export class Game {
  private readonly coins: Coins;
  private readonly sound = new Sound();
  private readonly marker: THREE.Mesh;
  private balance: number = CONFIG.start.balance;
  private won = 0;
  private acc = 0;
  private lastFrame = 0;
  private lastDrop = 0;
  private lastSave = 0;
  private markerX = 0;
  private markerFlash = 0;

  constructor(private readonly stage: Stage, private readonly physics: Physics, private readonly hud: Hud) {
    this.coins = new Coins(physics, stage.scene);
    this.marker = this.makeMarker();
  }

  /** Restores the saved table or builds a fresh one and lets it settle. */
  start(): void {
    const saved = loadState();
    if (saved && saved.coins.length > 0) {
      this.balance = saved.balance;
      this.won = saved.won;
      for (const pose of saved.coins) this.coins.add(pose);
      this.settle(30);
    } else {
      this.coins.scatter(CONFIG.start.tableCoins);
      this.settle(CONFIG.start.settleSteps);
      this.won = 0; // coins pushed off while settling are not the player's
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
    this.coins.collectFallen(() => {});
    this.coins.sync();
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
    if (this.balance <= 0 || this.coins.full || now - this.lastDrop < CONFIG.drop.cooldownMs) return false;
    this.lastDrop = now;
    this.balance--;
    this.hud.setBalance(this.balance);
    this.hud.hideHint();
    this.coins.drop(x);
    this.markerX = x;
    this.markerFlash = 1;
    return true;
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

    this.coins.collectFallen((kind, pos) => this.onCoinExit(kind, pos));
    this.coins.sync();
    const pp = this.physics.pusherPosition;
    this.stage.pusher.position.set(pp.x, pp.y, pp.z);
    this.updateMarker(dt);
    this.stage.render();

    if (now - this.lastSave > CONFIG.saveEveryMs) { this.lastSave = now; this.save(); }
    requestAnimationFrame(this.frame);
  };

  private onCoinExit(kind: 'won' | 'lost', pos: THREE.Vector3): void {
    if (kind !== 'won') return;
    this.won++;
    this.balance++;
    this.hud.setBalance(this.balance, true);
    this.hud.setWon(this.won, true);
    const s = pos.project(this.stage.camera);
    this.hud.popup((s.x + 1) / 2 * window.innerWidth, (1 - s.y) / 2 * window.innerHeight, '+1');
    this.sound.win();
    navigator.vibrate?.(12);
  }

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
    saveState({ balance: this.balance, won: this.won, coins: this.coins.poses() });
  }

  private exposeQaHooks(): void {
    (window as unknown as Record<string, unknown>).__dozer = {
      drop: (x = 0) => this.dropAt(x),
      state: () => ({ balance: this.balance, won: this.won, coins: this.coins.count }),
    };
  }
}
