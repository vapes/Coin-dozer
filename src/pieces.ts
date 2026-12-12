import * as THREE from 'three';
import { CONFIG } from './config';
import { createKinds, KIND_IDS, type KindId, type PieceKind } from './kinds';
import type { Body, Physics, Pose, Vec3 } from './physics';

/** Saved table: poses per kind. */
export type PieceSave = Partial<Record<KindId, Pose[]>>;

interface Group {
  kind: PieceKind;
  mesh: THREE.InstancedMesh;
  bodies: Body[];
}

/** Every piece on the table (coins + prizes): Rapier bodies, one InstancedMesh per kind. */
export class Pieces {
  readonly kinds: Record<KindId, PieceKind>;
  private readonly groups: Record<KindId, Group>;
  private readonly m = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3(1, 1, 1);

  constructor(private readonly physics: Physics, scene: THREE.Scene) {
    this.kinds = createKinds(physics.R);
    const groups = {} as Record<KindId, Group>;
    for (const id of KIND_IDS) {
      const kind = this.kinds[id];
      const mesh = new THREE.InstancedMesh(kind.geometry, kind.material, kind.max);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
      groups[id] = { kind, mesh, bodies: [] };
    }
    this.groups = groups;
  }

  count(id: KindId): number {
    return this.groups[id].bodies.length;
  }

  get prizeCount(): number {
    return this.count('chip') + this.count('gem') + this.count('chest');
  }

  full(id: KindId): boolean {
    return this.count(id) >= this.groups[id].kind.max;
  }

  add(id: KindId, pose: Pose, velocity?: Vec3): boolean {
    const g = this.groups[id];
    if (this.full(id)) return false;
    g.bodies.push(this.physics.createBody(g.kind.collider(), pose, velocity));
    return true;
  }

  /** Drops a piece from above the pusher at table x. */
  drop(id: KindId, x: number): boolean {
    const d = CONFIG.drop;
    const j = () => (Math.random() - 0.5) * d.jitter * 2;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(j() * 4, Math.random() * Math.PI, j() * 4));
    return this.add(id, [x + j(), d.y, d.z + j(), q.x, q.y, q.z, q.w], { x: 0, y: -2, z: 0.4 });
  }

  /** Random x along the drop line. */
  static randomDropX(): number {
    const lim = CONFIG.table.halfWidth - CONFIG.drop.edgeMargin - 0.2;
    return (Math.random() * 2 - 1) * lim;
  }

  /** Scatters coins over the table and the pusher top, plus a few prizes on the table. */
  scatter(coins: number, prizes: KindId[]): void {
    const { halfWidth, frontZ } = CONFIG.table;
    const pusherTop = CONFIG.pusher.halfHeight * 2;
    const place = (id: KindId, onPusher: boolean, layer: number, maxZ = frontZ - 0.6) => {
      const x = (Math.random() * 2 - 1) * (halfWidth - 0.7);
      const z = onPusher ? -3.9 + Math.random() * 1.4 : -0.3 + Math.random() * (maxZ + 0.3);
      const y = (onPusher ? pusherTop : 0) + 0.3 + layer * 0.25;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.3, Math.random() * 6, 0));
      this.add(id, [x, y, z, q.x, q.y, q.z, q.w]);
    };
    for (let i = 0; i < coins; i++) place('coin', i % 4 === 3, i % 6);
    prizes.forEach((id, i) => place(id, false, 7 + i, 0.9)); // far enough from the edge to survive settling
  }

  /** Removes pieces that fell off the table and reports each one. */
  collectFallen(onExit: (kind: PieceKind, won: boolean, pos: THREE.Vector3) => void): void {
    for (const id of KIND_IDS) {
      const g = this.groups[id];
      for (let i = g.bodies.length - 1; i >= 0; i--) {
        const b = g.bodies[i];
        const t = b.translation();
        if (t.y > CONFIG.killY) continue;
        const won = t.z > CONFIG.table.frontZ - 0.1;
        onExit(g.kind, won, new THREE.Vector3(t.x, 0, CONFIG.table.frontZ));
        this.physics.removeBody(b);
        g.bodies[i] = g.bodies[g.bodies.length - 1];
        g.bodies.pop();
      }
    }
  }

  /** Copies body poses into the instance buffers. */
  sync(): void {
    for (const id of KIND_IDS) {
      const { bodies, mesh } = this.groups[id];
      for (let i = 0; i < bodies.length; i++) {
        const t = bodies[i].translation();
        const r = bodies[i].rotation();
        this.p.set(t.x, t.y, t.z);
        this.q.set(r.x, r.y, r.z, r.w);
        this.m.compose(this.p, this.q, this.s);
        mesh.setMatrixAt(i, this.m);
      }
      mesh.count = bodies.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  save(): PieceSave {
    const k = (v: number) => Math.round(v * 1000) / 1000;
    const out: PieceSave = {};
    for (const id of KIND_IDS) {
      out[id] = this.groups[id].bodies.map(b => {
        const t = b.translation();
        const r = b.rotation();
        return [k(t.x), k(t.y), k(t.z), k(r.x), k(r.y), k(r.z), k(r.w)] as Pose;
      });
    }
    return out;
  }

  load(data: PieceSave): void {
    for (const id of KIND_IDS) for (const pose of data[id] ?? []) this.add(id, pose);
  }
}
