import * as THREE from 'three';
import { CONFIG } from './config';
import { feltTexture, pusherTexture } from './textures';

/**
 * Static 3D parts of the cabinet below the board image: floor, glass side walls,
 * purple side panels, front lip and the dark pit. The back wall and bulbs come from the board.
 */
export function buildCabinet(scene: THREE.Scene): void {
  const t = CONFIG.table;
  const length = t.frontZ - t.backZ;
  const midZ = (t.frontZ + t.backZ) / 2;

  const felt = new THREE.MeshStandardMaterial({ map: feltTexture(), roughness: 0.8, metalness: 0 });
  const lip = new THREE.MeshStandardMaterial({ color: '#4a1f78', roughness: 0.5, metalness: 0.2 });
  // BoxGeometry material order: +x, -x, +y (top), -y, +z (front), -z
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(t.halfWidth * 2, t.floorThickness, length),
    [lip, lip, felt, lip, lip, lip],
  );
  floor.position.set(0, -t.floorThickness / 2, midZ);
  floor.receiveShadow = true;
  scene.add(floor);

  const gold = new THREE.MeshStandardMaterial({ color: '#ffc845', metalness: 1, roughness: 0.25 });
  const edge = new THREE.Mesh(new THREE.BoxGeometry(t.halfWidth * 2 + t.wallThickness * 2, 0.1, 0.1), gold);
  edge.position.set(0, -0.05, t.frontZ - 0.05);
  scene.add(edge);

  const glass = new THREE.MeshPhysicalMaterial({
    color: '#e6dcff', metalness: 0, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false,
  });
  const panel = new THREE.MeshStandardMaterial({ color: '#3a1263', roughness: 0.55, metalness: 0.2, emissive: '#1c0634', emissiveIntensity: 0.5 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#e8e0ff', metalness: 1, roughness: 0.15 });
  for (const side of [-1, 1]) {
    const wx = side * (t.halfWidth + t.wallThickness / 2);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(t.wallThickness, t.wallHeight, length), glass);
    wall.position.set(wx, t.wallHeight / 2, midZ);
    scene.add(wall);
    // chrome edge of the glass, then the purple cabinet side outside it
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, length), chrome);
    trim.position.set(wx, t.wallHeight, midZ);
    scene.add(trim);
    const sideW = 1.6;
    const sideH = t.wallHeight + 1.5;
    const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(sideW, sideH, length + 1), panel);
    sidePanel.position.set(side * (t.halfWidth + t.wallThickness + sideW / 2), sideH / 2 - 1.5, midZ + 0.5);
    sidePanel.receiveShadow = true;
    scene.add(sidePanel);
  }

  // Invisible back wall: writes depth only, so whatever is behind it (the retracted pusher)
  // stays hidden and the board image shows through the transparent canvas.
  const bw = CONFIG.backWall;
  const top = CONFIG.pusher.halfHeight * 2 + bw.gapAbovePusher;
  const occluder = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 30),
    new THREE.MeshBasicMaterial({ colorWrite: false }),
  );
  occluder.position.set(0, top + 15, bw.z + bw.thickness / 2);
  occluder.renderOrder = -1;
  scene.add(occluder);
}

export function buildPusher(scene: THREE.Scene): THREE.Mesh {
  const { halfWidth } = CONFIG.table;
  const { halfHeight, halfDepth } = CONFIG.pusher;
  const front = new THREE.MeshStandardMaterial({ map: pusherTexture(), metalness: 0.2, roughness: 0.4 });
  const top = new THREE.MeshStandardMaterial({ color: '#a893cf', metalness: 0.6, roughness: 0.32 });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry((halfWidth - 0.02) * 2, halfHeight * 2, halfDepth * 2),
    [top, top, top, top, front, top],
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
