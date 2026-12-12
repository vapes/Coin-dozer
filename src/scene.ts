import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CONFIG } from './config';
import { feltTexture, pusherTexture } from './textures';

/** Three.js renderer, camera, lights and the static cabinet meshes (plus the pusher mesh). */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  readonly pusher: THREE.Mesh;
  private readonly camBase = new THREE.Vector3();
  private readonly camTarget = new THREE.Vector3(0, -0.4, -1.75);
  private shakeAmount = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.background = new THREE.Color('#120a1f');
    this.scene.fog = new THREE.Fog('#120a1f', 16, 30);

    this.addLights();
    this.addCabinet();
    this.pusher = this.makePusher();
    this.resize();
  }

  private addLights(): void {
    this.scene.add(new THREE.HemisphereLight('#ffe6c0', '#2a1040', 0.6));
    const sun = new THREE.DirectionalLight('#fff2d6', 2.2);
    sun.position.set(3, 12, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = -5; sc.right = 5; sc.top = 7; sc.bottom = -7; sc.near = 1; sc.far = 30;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.02;
    sun.target.position.set(0, 0, -1);
    this.scene.add(sun, sun.target);
    const rim = new THREE.PointLight('#ff4fd8', 12, 14);
    rim.position.set(0, 4, -6);
    this.scene.add(rim);
  }

  private addCabinet(): void {
    const t = CONFIG.table;
    const length = t.frontZ - t.backZ;
    const midZ = (t.frontZ + t.backZ) / 2;

    const felt = new THREE.MeshStandardMaterial({ map: feltTexture(), roughness: 0.85, metalness: 0 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(t.halfWidth * 2, t.floorThickness, length), felt);
    floor.position.set(0, -t.floorThickness / 2, midZ);
    floor.receiveShadow = true;
    this.scene.add(floor);

    const chrome = new THREE.MeshStandardMaterial({ color: '#d8d8e8', metalness: 1, roughness: 0.18 });
    const edge = new THREE.Mesh(new THREE.BoxGeometry(t.halfWidth * 2 + t.wallThickness * 2, 0.12, 0.12), chrome);
    edge.position.set(0, -0.06, t.frontZ - 0.06);
    this.scene.add(edge);

    const glass = new THREE.MeshPhysicalMaterial({
      color: '#bfa6ff', metalness: 0, roughness: 0.05, transparent: true, opacity: 0.18, depthWrite: false,
    });
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(t.wallThickness, t.wallHeight, length), glass);
      wall.position.set(side * (t.halfWidth + t.wallThickness / 2), t.wallHeight / 2, midZ);
      this.scene.add(wall);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(t.wallThickness + 0.04, 0.1, length), chrome);
      rail.position.set(wall.position.x, t.wallHeight, midZ);
      this.scene.add(rail);
    }

    const bw = CONFIG.backWall;
    const top = CONFIG.pusher.halfHeight * 2 + bw.gapAbovePusher;
    const backH = t.wallHeight + 1 - top;
    const backMat = new THREE.MeshStandardMaterial({ color: '#2b0f4a', metalness: 0.3, roughness: 0.5, emissive: '#3d0b5c', emissiveIntensity: 0.4 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(t.halfWidth * 2 + t.wallThickness * 2, backH, bw.thickness), backMat);
    back.position.set(0, top + backH / 2, bw.z);
    back.castShadow = true;
    this.scene.add(back);
    this.addBulbs(top + 0.35, bw.z + bw.thickness / 2 + 0.02);

    const pit = new THREE.Mesh(
      new THREE.PlaneGeometry(t.halfWidth * 2 + 2, 6),
      new THREE.MeshBasicMaterial({ color: '#07030c' }),
    );
    pit.rotation.x = -Math.PI / 2;
    pit.position.set(0, -2.5, t.frontZ + 3);
    this.scene.add(pit);
  }

  /** A row of glowing bulbs on the back wall (static, no per-frame cost). */
  private addBulbs(y: number, z: number): void {
    const geo = new THREE.SphereGeometry(0.09, 12, 8);
    const colors = ['#ffd75a', '#ff5fd2', '#5fe6ff'];
    const count = 13;
    const w = CONFIG.table.halfWidth - 0.3;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colors[i % colors.length] });
      const bulb = new THREE.Mesh(geo, mat);
      bulb.position.set(-w + (2 * w * i) / (count - 1), y, z);
      this.scene.add(bulb);
    }
  }

  private makePusher(): THREE.Mesh {
    const { halfWidth } = CONFIG.table;
    const { halfHeight, halfDepth } = CONFIG.pusher;
    const front = new THREE.MeshStandardMaterial({ map: pusherTexture(), metalness: 0.2, roughness: 0.4 });
    const steel = new THREE.MeshStandardMaterial({ color: '#7c7c92', metalness: 0.85, roughness: 0.4 });
    // BoxGeometry material order: +x, -x, +y, -y, +z (front), -z
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry((halfWidth - 0.02) * 2, halfHeight * 2, halfDepth * 2),
      [steel, steel, steel, steel, front, steel],
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return mesh;
  }

  /** Fits the table width into a portrait (or landscape) screen. */
  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    const halfWidth = CONFIG.table.halfWidth + 0.6;
    const dist = 11.5;
    const hFov = 2 * Math.atan(halfWidth / dist);
    const vFov = 2 * Math.atan(Math.tan(hFov / 2) / aspect);
    this.camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(vFov), 42, 80);
    this.camBase.set(0, 9.8, 6.6);
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(this.camTarget);
    this.camera.updateProjectionMatrix();
  }

  /** Kicks the camera; strength in world units, decays on its own. */
  shake(strength: number): void {
    this.shakeAmount = Math.min(0.25, Math.max(this.shakeAmount, strength));
  }

  update(dt: number): void {
    if (this.shakeAmount <= 0.001) {
      if (this.shakeAmount > 0) { this.shakeAmount = 0; this.camera.position.copy(this.camBase); this.camera.lookAt(this.camTarget); }
      return;
    }
    const a = this.shakeAmount;
    this.camera.position.set(
      this.camBase.x + (Math.random() - 0.5) * a,
      this.camBase.y + (Math.random() - 0.5) * a,
      this.camBase.z - a * 0.6,
    );
    this.camera.lookAt(this.camTarget);
    this.shakeAmount *= Math.exp(-dt * 6);
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }
}
