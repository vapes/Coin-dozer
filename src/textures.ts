import * as THREE from 'three';

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!];
}

function toTexture(c: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Coin face: gold disc with a raised rim, inner ring and a star. */
export function coinFaceTexture(): THREE.CanvasTexture {
  const S = 256;
  const [c, g] = canvas(S);
  const r = S / 2;
  const grad = g.createRadialGradient(r * 0.7, r * 0.6, 10, r, r, r);
  grad.addColorStop(0, '#fff3b0');
  grad.addColorStop(0.45, '#f6c945');
  grad.addColorStop(1, '#b07a10');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);

  g.lineWidth = 10;
  g.strokeStyle = '#8a5a05';
  g.beginPath(); g.arc(r, r, r - 14, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 4;
  g.strokeStyle = '#ffe9a0';
  g.beginPath(); g.arc(r, r, r - 22, 0, Math.PI * 2); g.stroke();

  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    g.fillStyle = i % 2 ? '#c99319' : '#ffe27a';
    g.beginPath(); g.arc(r + Math.cos(a) * (r - 34), r + Math.sin(a) * (r - 34), 3, 0, Math.PI * 2); g.fill();
  }

  g.save();
  g.translate(r, r);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? 26 : 62;
    g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  g.closePath();
  g.fillStyle = '#d9a21e';
  g.shadowColor = 'rgba(80, 45, 0, 0.8)';
  g.shadowBlur = 8;
  g.shadowOffsetY = 4;
  g.fill();
  g.shadowColor = 'transparent';
  g.lineWidth = 3;
  g.strokeStyle = '#fff0b0';
  g.stroke();
  g.restore();
  return toTexture(c);
}

/** Coin edge: vertical reeding. */
export function coinEdgeTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(128);
  for (let x = 0; x < 128; x += 4) {
    g.fillStyle = '#f2c03a'; g.fillRect(x, 0, 2, 128);
    g.fillStyle = '#9c6a0c'; g.fillRect(x + 2, 0, 2, 128);
  }
  const tex = toTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(12, 1);
  return tex;
}

/** Playfield: deep-purple felt with subtle diamond pattern and a gold front stripe. */
export function feltTexture(): THREE.CanvasTexture {
  const S = 512;
  const [c, g] = canvas(S);
  g.fillStyle = '#5b2a8e';
  g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  g.lineWidth = 2;
  for (let i = -S; i < S * 2; i += 48) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke();
    g.beginPath(); g.moveTo(i, S); g.lineTo(i + S, 0); g.stroke();
  }
  for (let i = 0; i < 3000; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`;
    g.fillRect(Math.random() * S, Math.random() * S, 2, 2);
  }
  const tex = toTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  return tex;
}

/** Pusher front face: red/yellow arcade chevrons. */
export function pusherTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256);
  g.fillStyle = '#c0182c';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#ffcc33';
  for (let x = -256; x < 512; x += 64) {
    g.beginPath();
    g.moveTo(x, 256); g.lineTo(x + 32, 256); g.lineTo(x + 32 + 128, 0); g.lineTo(x + 128, 0);
    g.closePath(); g.fill();
  }
  const tex = toTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}
