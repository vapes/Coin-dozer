import * as THREE from 'three';

function canvas(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function toTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Casino chip face: coloured disc, white rim inserts, value in the middle. */
export function chipFaceTexture(color: string, label: string): THREE.CanvasTexture {
  const S = 256;
  const [c, g] = canvas(S);
  const r = S / 2;
  g.fillStyle = color;
  g.fillRect(0, 0, S, S);
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.save();
    g.translate(r, r);
    g.rotate(a);
    g.fillRect(-14, -r + 4, 28, 34);
    g.restore();
  }
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.setLineDash([10, 8]);
  g.beginPath(); g.arc(r, r, r - 52, 0, Math.PI * 2); g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#ffffff';
  g.font = 'bold 96px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, r, r + 6);
  return toTexture(c);
}

/** Chip edge: coloured band with white stripes. */
export function chipEdgeTexture(color: string): THREE.CanvasTexture {
  const [c, g] = canvas(128, 32);
  g.fillStyle = color;
  g.fillRect(0, 0, 128, 32);
  g.fillStyle = '#ffffff';
  for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 12, 32);
  const tex = toTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

/** Treasure chest side: wooden planks, gold bands and corners. */
export function chestTexture(): THREE.CanvasTexture {
  const S = 256;
  const [c, g] = canvas(S);
  for (let y = 0; y < S; y += 32) {
    g.fillStyle = (y / 32) % 2 ? '#7a3f12' : '#8c4a17';
    g.fillRect(0, y, S, 32);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, y + 30, S, 2);
  }
  const gold = g.createLinearGradient(0, 0, 0, S);
  gold.addColorStop(0, '#ffe680');
  gold.addColorStop(1, '#c98a10');
  g.fillStyle = gold;
  g.fillRect(0, 0, S, 18);
  g.fillRect(0, S - 18, S, 18);
  g.fillRect(0, 0, 18, S);
  g.fillRect(S - 18, 0, 18, S);
  g.fillRect(S / 2 - 12, 0, 24, S);
  g.fillStyle = '#5a3a00';
  g.fillRect(S / 2 - 22, S / 2 - 26, 44, 52);
  g.fillStyle = '#ffd54a';
  g.fillRect(S / 2 - 16, S / 2 - 20, 32, 40);
  g.fillStyle = '#3a2400';
  g.beginPath(); g.arc(S / 2, S / 2 - 4, 6, 0, Math.PI * 2); g.fill();
  g.fillRect(S / 2 - 3, S / 2, 6, 12);
  return toTexture(c);
}
