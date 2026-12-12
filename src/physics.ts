import RAPIER from '@dimforge/rapier3d-compat';
import { CONFIG } from './config';

export type Rapier = typeof RAPIER;
export type Body = RAPIER.RigidBody;

/** Pose of a coin: position + rotation quaternion. */
export type Pose = [x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number];

/** Rapier world with the dozer cabinet: floor, side walls, back wall and the moving pusher. */
export class Physics {
  readonly world: RAPIER.World;
  readonly events: RAPIER.EventQueue;
  readonly pusher: Body;
  private time = 0;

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

    const body = R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, pu.halfHeight, this.pusherZ(0));
    this.pusher = this.world.createRigidBody(body);
    const collider = R.ColliderDesc.cuboid(t.halfWidth - 0.02, pu.halfHeight, pu.halfDepth).setFriction(0.6);
    this.world.createCollider(collider, this.pusher);
  }

  static async create(): Promise<Physics> {
    await RAPIER.init();
    return new Physics(RAPIER);
  }

  /** Z of the pusher body's centre at time t (seconds). */
  pusherZ(t: number): number {
    const { frontMin, frontMax, periodSec, halfDepth } = CONFIG.pusher;
    const mid = (frontMin + frontMax) / 2;
    const amp = (frontMax - frontMin) / 2;
    return mid + amp * Math.sin((t / periodSec) * Math.PI * 2) - halfDepth;
  }

  /** One fixed step: moves the pusher, then advances the simulation. */
  step(onImpact?: (force: number) => void): void {
    this.time += CONFIG.physics.timestep;
    this.pusher.setNextKinematicTranslation({ x: 0, y: CONFIG.pusher.halfHeight, z: this.pusherZ(this.time) });
    this.world.step(this.events);
    this.events.drainContactForceEvents(e => onImpact?.(e.maxForceMagnitude()));
    this.events.drainCollisionEvents(() => {});
  }

  get pusherPosition(): RAPIER.Vector {
    return this.pusher.translation();
  }

  createCoin(pose: Pose, velocity?: { x: number; y: number; z: number }): Body {
    const { R } = this;
    const c = CONFIG.coin;
    const desc = R.RigidBodyDesc.dynamic()
      .setTranslation(pose[0], pose[1], pose[2])
      .setRotation({ x: pose[3], y: pose[4], z: pose[5], w: pose[6] })
      .setLinearDamping(c.linearDamping)
      .setAngularDamping(c.angularDamping)
      .setCcdEnabled(true);
    if (velocity) desc.setLinvel(velocity.x, velocity.y, velocity.z);
    const body = this.world.createRigidBody(desc);
    const collider = R.ColliderDesc.roundCylinder(c.halfThickness - c.border, c.radius - c.border, c.border)
      .setFriction(c.friction)
      .setRestitution(c.restitution)
      .setDensity(c.density)
      .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS)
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
