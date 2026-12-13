import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildCabinet, buildPusher } from './cabinet';
import { CONFIG } from './config';
import type { Layout } from './layout';

/**
 * Three.js renderer (transparent, over the board image), camera, lights and the cabinet meshes.
 * The camera is fitted so the 3D back wall base lands exactly on the board's bulb row.
 */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  readonly pusher: THREE.Mesh;
  private readonly shell = document.getElementById('stage')!;
  private shakeAmount = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas, alpha: true, antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.addLights();
    buildCabinet(this.scene);
    this.pusher = buildPusher(this.scene);
    this.camera.position.set(0, 9.8, 6.6);
    this.camera.lookAt(0, -0.4, -1.75);
  }

  private addLights(): void {
    this.scene.add(new THREE.HemisphereLight('#ffe6f0', '#3a1660', 0.7));
    const sun = new THREE.DirectionalLight('#fff2d6', 2.1);
    sun.position.set(3, 12, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = -5; sc.right = 5; sc.top = 7; sc.bottom = -7; sc.near = 1; sc.far = 30;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.02;
    sun.target.position.set(0, 0, -1);
    this.scene.add(sun, sun.target);
    const glow = new THREE.PointLight('#ff6fe0', 14, 12);
    glow.position.set(0, 3, -4);
    this.scene.add(glow);
  }

  /**
   * Fits the camera to the board: the table width at the back wall base matches the board's
   * wall base span (field of view), and that base lands on the board's bulb row (view offset).
   */
  resize(l: Layout): void {
    const { width: w, height: h } = l;
    const sk = CONFIG.skin;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.clearViewOffset();
    this.camera.updateMatrixWorld();

    const base = new THREE.Vector3(
      CONFIG.table.halfWidth,
      CONFIG.pusher.halfHeight * 2 + CONFIG.backWall.gapAbovePusher,
      CONFIG.backWall.z + CONFIG.backWall.thickness / 2,
    );
    const leftPx = l.colX + sk.wallLeftX * l.scale;
    const rightPx = l.colX + sk.wallRightX * l.scale;
    const targetNdc = (rightPx - leftPx) / w; // half span in NDC = (span / w * 2) / 2
    let lo = 10, hi = 120;
    for (let i = 0; i < 30; i++) {
      this.camera.fov = (lo + hi) / 2;
      this.camera.updateProjectionMatrix();
      const ndc = base.clone().project(this.camera).x;
      if (ndc > targetNdc) lo = this.camera.fov; else hi = this.camera.fov;
    }

    const p = base.clone().project(this.camera);
    const baseY = ((1 - p.y) / 2) * h;
    const wantY = l.boardTop + sk.wallBaseY * l.scale;
    const offsetX = -((leftPx + rightPx) / 2 - w / 2);
    this.camera.setViewOffset(w, h, offsetX, -(wantY - baseY), w, h);
    this.camera.updateProjectionMatrix();
  }

  /** Screen shake of the whole stage (board + canvas move together, so they stay aligned). */
  shake(strength: number): void {
    this.shakeAmount = Math.min(0.25, Math.max(this.shakeAmount, strength));
  }

  update(dt: number): void {
    if (this.shakeAmount <= 0.002) {
      if (this.shakeAmount > 0) { this.shakeAmount = 0; this.shell.style.transform = ''; }
      return;
    }
    const px = this.shakeAmount * 60;
    this.shell.style.transform = `translate(${(Math.random() - 0.5) * px}px, ${(Math.random() - 0.5) * px}px)`;
    this.shakeAmount *= Math.exp(-dt * 6);
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }
}
