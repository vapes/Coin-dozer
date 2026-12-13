import { CONFIG } from './config';

/** Screen placement of the game column and the cabinet board (CSS pixels). */
export interface Layout {
  width: number;
  height: number;
  /** Game column: full width on phones, centred with margins on wide screens. */
  colX: number;
  colW: number;
  /** CSS px per mockup px. */
  scale: number;
  boardTop: number;
}

export function computeLayout(): Layout {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const colW = Math.min(width, height * CONFIG.skin.maxAspect);
  return {
    width,
    height,
    colX: (width - colW) / 2,
    colW,
    scale: colW / CONFIG.skin.width,
    boardTop: 0,
  };
}

/** Mockup pixel → screen CSS pixel. */
export function toScreen(l: Layout, x: number, y: number): [number, number] {
  return [l.colX + x * l.scale, l.boardTop + y * l.scale];
}
