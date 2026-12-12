import * as THREE from 'three';
import { CONFIG } from './config';
import type { Body, Physics, Pose } from './physics';
import { coinEdgeTexture, coinFaceTexture } from './textures';

export type CoinExit = 'won' | 'lost';

/** All coins: Rapier bodies drawn with one InstancedMesh (one draw call for every coin). */
export class Coins {
  readonly mesh: THREE.InstancedMesh;
  private readonly bodies: Body[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3(1, 1, 1);

  constructor(private readonly physics: Physics, scene: THREE.Scene) {
    const c = CONFIG.coin;
    const geo = new THREE.CylinderGeometry(c.radius, c.radius, c.halfThickness * 2, 32, 1);
    const face = new THREE.MeshStandardMaterial({ map: coinFaceTexture(), metalness: 0.85, roughness: 0.28 });
    const edge = new THREE.MeshStandardMaterial({ map: coinEdgeTexture(), metalness: 0.9, roughness: 0.32 });
    // CylinderGeometry groups: 0 = side, 1 = top cap, 2 = bottom cap
    this.mesh = new THREE.InstancedMesh(geo, [edge, face, face], c.maxCoins);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  get count(): number {
    return this.bodies.length;
  }

  get full(): boolean {
    return this.bodies.length >= CONFIG.coin.maxCoins;
  }

  add(pose: Pose, velocity?: { x: number; y: number; z: number }): void {
    if (this.full) return;
    this.bodies.push(this.physics.createCoin(pose, velocity));
  }

  /** Drops a fresh coin above the pusher at table x. */
  drop(x: number): void {
    const d = CONFIG.drop;
    const j = () => (Math.random() - 0.5) * d.jitter * 2;
    const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(j() * 4, Math.random() * Math.PI, j() * 4));
    this.add([x + j(), d.y, d.z + j(), tilt.x, tilt.y, tilt.z, tilt.w], { x: 0, y: -2, z: 0.4 });
  }

  /** Scatters coins over the table and the pusher top for a fresh game (settled by the caller). */
  scatter(n: number): void {
    const { halfWidth, frontZ } = CONFIG.table;
    const r = CONFIG.coin.radius;
    const pusherTop = CONFIG.pusher.halfHeight * 2;
    for (let i = 0; i < n; i++) {
      const onPusher = i % 4 === 3;
      const x = (Math.random() * 2 - 1) * (halfWidth - r - 0.05);
      const z = onPusher ? -3.9 + Math.random() * 1.4 : -0.3 + Math.random() * (frontZ - 0.6);
      const y = (onPusher ? pusherTop : 0) + 0.3 + (i % 6) * 0.25;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.3, Math.random() * 6, 0));
      this.add([x, y, z, q.x, q.y, q.z, q.w]);
    }
  }

  /** Removes coins that fell off the table; reports each one with its screen-space anchor. */
  collectFallen(onExit: (kind: CoinExit, pos: THREE.Vector3) => void): void {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      const t = b.translation();
      if (t.y > CONFIG.killY) continue;
      const kind: CoinExit = t.z > CONFIG.table.frontZ - 0.1 ? 'won' : 'lost';
      onExit(kind, new THREE.Vector3(t.x, 0, CONFIG.table.frontZ));
      this.physics.removeBody(b);
      this.bodies[i] = this.bodies[this.bodies.length - 1];
      this.bodies.pop();
    }
  }

  /** Copies body poses into the instance buffer. */
  sync(): void {
    const n = this.bodies.length;
    for (let i = 0; i < n; i++) {
      const b = this.bodies[i];
      const t = b.translation();
      const r = b.rotation();
      this.p.set(t.x, t.y, t.z);
      this.q.set(r.x, r.y, r.z, r.w);
      this.m.compose(this.p, this.q, this.s);
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  poses(): Pose[] {
    return this.bodies.map(b => {
      const t = b.translation();
      const r = b.rotation();
      const k = (v: number) => Math.round(v * 1000) / 1000;
      return [k(t.x), k(t.y), k(t.z), k(r.x), k(r.y), k(r.z), k(r.w)];
    });
  }
}
