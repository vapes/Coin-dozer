import { CONFIG } from './config';
import type { Pose } from './physics';

export interface SaveState {
  balance: number;
  won: number;
  coins: Pose[];
}

export function loadState(): SaveState | null {
  try {
    const raw = localStorage.getItem(CONFIG.storageKey);
    if (!raw) return null;
    const s = JSON.parse(raw) as SaveState;
    if (typeof s.balance !== 'number' || !Array.isArray(s.coins)) return null;
    return s;
  } catch {
    return null;
  }
}

export function saveState(s: SaveState): void {
  try {
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(s));
  } catch {
    // storage full or disabled (private mode) — the game still works without saving
  }
}

export function clearState(): void {
  try { localStorage.removeItem(CONFIG.storageKey); } catch { /* ignore */ }
}
