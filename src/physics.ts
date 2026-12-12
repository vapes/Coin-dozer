import RAPIER from '@dimforge/rapier3d-compat';
import { CONFIG } from './config';

export type Rapier = typeof RAPIER;
export type Body = RAPIER.RigidBody;
export type ColliderDesc = RAPIER.ColliderDesc;
export type Vec3 = { x: number; y: number; z: number };

/** Pose of a piece: position + rotation quaternion. */
export type Pose = [x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number];

/** Rapier world with the dozer cabinet: floor, side walls, back wall and the moving pusher. */
export class Physics {
  readonly world: RAPIER.World;
  readonly events: RAPIER.EventQueue;
  readonly pusher: Body;
  private phase = 0;
  private speed = 1;
  private stroke = 0;
  private boost = false;

  private constructor(readonly R: Rapier) {
    const { physics: p, table: t, pusher: pu, backWall: bw } = CONFIG;
    this.world = new R.World({ x: 0, y: p.gravity, z: 0 });
    this.world.timestep = p.timestep;
    this.world.integrationParameters.numSolverIterations = p.solverIterations;
    this.events = new R.EventQueue(true);

    const length = t.frontZ - t.backZ;
    const midZ = (t.frontZ + t.backZ) / 2;
    this.fixedBox(t.halfWidth + t.wallThickness, t.floorThickness / 2, length / 2, 0, -t.floorThickness / 2, midZ, 0.5);
    for (const side of [-1, 1]) {
      const x = side * (t.halfWidth + t.wallThickness / 2);
      this.fixedBox(t.wallThickness / 2, t.wallHeight / 2, length / 2, x, t.wallHeight / 2, midZ, 0.1);
    }
    const top = pu.halfHeight * 2 + bw.gapAbovePusher;
    const wallH = t.wallHeight + 1 - top;
    this.fixedBox(t.halfWidth, wallH / 2, bw.thickness / 2, 0, top + wallH / 2, bw.z, 0.2);

    const body = R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, pu.halfHeight, this.pusherZ());
    this.pusher = this.world.createRigidBody(body);
    const collider = R.ColliderDesc.cuboid(t.halfWidth - 0.02, pu.halfHeight, pu.halfDepth).setFriction(0.6);
    this.world.createCollider(collider, this.pusher);
  }

  static async create(): Promise<Physics> {
    await RAPIER.init();
    return new Physics(RAPIER);
  }

  /** Turbo pusher: faster and with a longer forward stroke (eased in and out). */
  setBoost(on: boolean): void {
    this.boost = on;
  }

  /** Z of the pusher body's centre for the current phase / stroke. */
  private pusherZ(): number {
    const { frontMin, frontMax, halfDepth } = CONFIG.pusher;
    const front = frontMax + this.stroke;
    const mid = (frontMin + front) / 2;
    const amp = (front - frontMin) / 2;
    return mid + amp * Math.sin(this.phase) - halfDepth;
  }

  /** One fixed step: moves the pusher, then advances the simulation. */
  step(onImpact?: (force: number) => void): void {
    const dt = CONFIG.physics.timestep;
    const { periodSec, easeRate } = CONFIG.pusher;
    const turbo = CONFIG.bonus.turbo;
    const k = 1 - Math.exp(-easeRate * dt);
    this.speed += ((this.boost ? turbo.speed : 1) - this.speed) * k;
    this.stroke += ((this.boost ? turbo.extraStroke : 0) - this.stroke) * k;
    this.phase += (dt / periodSec) * Math.PI * 2 * this.speed;
    this.pusher.setNextKinematicTranslation({ x: 0, y: CONFIG.pusher.halfHeight, z: this.pusherZ() });
    this.world.step(this.events);
    this.events.drainContactForceEvents(e => onImpact?.(e.maxForceMagnitude()));
    this.events.drainCollisionEvents(() => {});
  }

  get pusherPosition(): Vec3 {
    return this.pusher.translation();
  }

  /** A dynamic body with one collider (shape and material come from the piece kind). */
  createBody(collider: ColliderDesc, pose: Pose, velocity?: Vec3): Body {
    const c = CONFIG.coin;
    const desc = this.R.RigidBodyDesc.dynamic()
      .setTranslation(pose[0], pose[1], pose[2])
      .setRotation({ x: pose[3], y: pose[4], z: pose[5], w: pose[6] })
      .setLinearDamping(c.linearDamping)
      .setAngularDamping(c.angularDamping)
      .setCcdEnabled(true);
    if (velocity) desc.setLinvel(velocity.x, velocity.y, velocity.z);
    const body = this.world.createRigidBody(desc);
    collider
      .setActiveEvents(this.R.ActiveEvents.CONTACT_FORCE_EVENTS)
      .setContactForceEventThreshold(CONFIG.sound.forceThreshold);
    this.world.createCollider(collider, body);
    return body;
  }

  removeBody(body: Body): void {
    this.world.removeRigidBody(body);
  }

  private fixedBox(hx: number, hy: number, hz: number, x: number, y: number, z: number, friction: number): void {
    const body = this.world.createRigidBody(this.R.RigidBodyDesc.fixed().setTranslation(x, y, z));
    this.world.createCollider(this.R.ColliderDesc.cuboid(hx, hy, hz).setFriction(friction), body);
  }
}
