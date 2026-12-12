import * as THREE from 'three';
import { CONFIG } from './config';

function dotTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Pooled spark particles: one Points object, fixed buffers, dead sparks parked out of sight. */
export class Sparks {
  private readonly n = CONFIG.fx.sparks;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly vel = new Float32Array(this.n * 3);
  private readonly life = new Float32Array(this.n);
  private readonly base = new Float32Array(this.n * 3);
  private readonly geo = new THREE.BufferGeometry();
  private next = 0;
  private alive = 0;
  private readonly tmp = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.pos = new Float32Array(this.n * 3).fill(-100);
    this.col = new Float32Array(this.n * 3);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    const points = new THREE.Points(this.geo, new THREE.PointsMaterial({
      size: 0.22, map: dotTexture(), vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    points.frustumCulled = false;
    scene.add(points);
  }

  burst(at: THREE.Vector3, color: string, count: number): void {
    this.tmp.set(color);
    for (let k = 0; k < count; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.n;
      const a = Math.random() * Math.PI * 2;
      const sp = 1.5 + Math.random() * 3.5;
      this.pos.set([at.x + (Math.random() - 0.5) * 0.4, at.y + 0.2, at.z], i * 3);
      this.vel.set([Math.cos(a) * sp * 0.6, 3 + Math.random() * 4, Math.sin(a) * sp * 0.4 + 0.8], i * 3);
      this.base.set([this.tmp.r, this.tmp.g, this.tmp.b], i * 3);
      this.life[i] = 0.6 + Math.random() * 0.5;
    }
    this.alive = this.n;
  }

  update(dt: number): void {
    if (this.alive === 0) return;
    let alive = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const o = i * 3;
      if (this.life[i] <= 0) { this.pos[o + 1] = -100; continue; }
      alive++;
      this.vel[o + 1] -= 14 * dt;
      this.pos[o] += this.vel[o] * dt;
      this.pos[o + 1] += this.vel[o + 1] * dt;
      this.pos[o + 2] += this.vel[o + 2] * dt;
      const f = Math.min(1, this.life[i] * 2);
      this.col[o] = this.base[o] * f;
      this.col[o + 1] = this.base[o + 1] * f;
      this.col[o + 2] = this.base[o + 2] * f;
    }
    this.alive = alive;
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}
