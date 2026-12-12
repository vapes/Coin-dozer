import * as THREE from 'three';
import { CONFIG } from './config';
import type { ColliderDesc, Rapier } from './physics';
import { chestTexture, chipEdgeTexture, chipFaceTexture } from './prizeTextures';
import { coinEdgeTexture, coinFaceTexture } from './textures';

export type KindId = 'coin' | 'chip' | 'gem' | 'chest';
export const KIND_IDS: KindId[] = ['coin', 'chip', 'gem', 'chest'];
export const PRIZE_IDS: Exclude<KindId, 'coin'>[] = ['chip', 'gem', 'chest'];

/** One kind of piece on the table: how it looks, its physical shape and what it pays. */
export interface PieceKind {
  id: KindId;
  /** Balance added when it falls off the front edge. */
  value: number;
  /** Falling off also fires a bonus. */
  bonus: boolean;
  max: number;
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  collider(): ColliderDesc;
  /** Popup / spark colour. */
  color: string;
}

export function createKinds(R: Rapier): Record<KindId, PieceKind> {
  const c = CONFIG.coin;
  const surface = (d: ColliderDesc, friction: number, density: number) =>
    d.setFriction(friction).setRestitution(c.restitution).setDensity(density);

  const coinFace = new THREE.MeshStandardMaterial({ map: coinFaceTexture(), metalness: 0.85, roughness: 0.28 });
  const coinEdge = new THREE.MeshStandardMaterial({ map: coinEdgeTexture(), metalness: 0.9, roughness: 0.32 });
  const coin: PieceKind = {
    id: 'coin', value: 1, bonus: false, max: c.maxCoins, color: '#ffd75a',
    // CylinderGeometry groups: 0 = side, 1 = top cap, 2 = bottom cap
    geometry: new THREE.CylinderGeometry(c.radius, c.radius, c.halfThickness * 2, 32, 1),
    material: [coinEdge, coinFace, coinFace],
    collider: () => surface(R.ColliderDesc.roundCylinder(c.halfThickness - c.border, c.radius - c.border, c.border), c.friction, c.density),
  };

  const chipR = 0.6, chipH = 0.1;
  const chipColor = '#d3203a';
  const chipFace = new THREE.MeshStandardMaterial({ map: chipFaceTexture(chipColor, '5'), roughness: 0.45, metalness: 0.05 });
  const chipEdge = new THREE.MeshStandardMaterial({ map: chipEdgeTexture(chipColor), roughness: 0.45, metalness: 0.05 });
  const chip: PieceKind = {
    id: 'chip', value: 5, bonus: false, max: 12, color: '#ff5b6e',
    geometry: new THREE.CylinderGeometry(chipR, chipR, chipH * 2, 40, 1),
    material: [chipEdge, chipFace, chipFace],
    collider: () => surface(R.ColliderDesc.roundCylinder(chipH - 0.02, chipR - 0.02, 0.02), 0.5, 1.2),
  };

  const gemGeo = new THREE.IcosahedronGeometry(0.4, 0);
  gemGeo.scale(1, 0.72, 1);
  const gemPoints = new Float32Array(gemGeo.getAttribute('position').array);
  const gem: PieceKind = {
    id: 'gem', value: 10, bonus: false, max: 12, color: '#6ff0ff',
    geometry: gemGeo,
    material: new THREE.MeshStandardMaterial({
      color: '#39d7ff', emissive: '#0a5a8a', emissiveIntensity: 0.6, metalness: 0.1, roughness: 0.08, flatShading: true,
    }),
    collider: () => surface(R.ColliderDesc.convexHull(gemPoints)!, 0.4, 1.6),
  };

  const ch = { x: 0.5, y: 0.32, z: 0.36 };
  const chest: PieceKind = {
    id: 'chest', value: 25, bonus: true, max: 6, color: '#ffb347',
    geometry: new THREE.BoxGeometry(ch.x * 2, ch.y * 2, ch.z * 2),
    material: new THREE.MeshStandardMaterial({ map: chestTexture(), roughness: 0.6, metalness: 0.2 }),
    collider: () => surface(R.ColliderDesc.roundCuboid(ch.x - 0.03, ch.y - 0.03, ch.z - 0.03, 0.03), 0.55, 0.8),
  };

  return { coin, chip, gem, chest };
}

/** Picks a prize kind by CONFIG.prizes.weights. */
export function randomPrize(): Exclude<KindId, 'coin'> {
  const w = CONFIG.prizes.weights;
  const total = w.chip + w.gem + w.chest;
  let r = Math.random() * total;
  for (const id of PRIZE_IDS) {
    r -= w[id];
    if (r < 0) return id;
  }
  return 'chip';
}
