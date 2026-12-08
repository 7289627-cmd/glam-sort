import type { SaveState } from '../core/types';

const KEY = 'glam_sort_v3';
const isObj = (x: unknown): x is Readonly<Record<string, unknown>> => typeof x === 'object' && x !== null;
const num = (v: unknown, fb: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fb);
const cap = (v: unknown, fb: number): number => Math.max(0, Math.min(9999, Math.floor(num(v, fb))));

export const defaultSave = (): SaveState => ({
  v: 3,
  level: 1,
  coins: 0,
  streak: 0,
  charges: { undo: 3, magnet: 2, shuffle: 2, freeze: 2 },
  muted: false,
});

export function parseSave(raw: unknown): SaveState {
  if (!isObj(raw) || raw['v'] !== 3) return defaultSave();
  const c = isObj(raw['charges']) ? raw['charges'] : {};
  return {
    v: 3,
    level: Math.max(1, cap(raw['level'], 1)),
    coins: cap(raw['coins'], 0),
    streak: cap(raw['streak'], 0),
    charges: {
      undo: cap(c['undo'], 3),
      magnet: cap(c['magnet'], 2),
      shuffle: cap(c['shuffle'], 2),
      freeze: cap(c['freeze'], 2),
    },
    muted: raw['muted'] === true,
  };
}

export function loadSave(read: (k: string) => string | null): SaveState {
  try {
    const t = read(KEY);
    return t !== null && t !== '' ? parseSave(JSON.parse(t)) : defaultSave();
  } catch {
    return defaultSave();
  }
}

export function storeSave(write: (k: string, v: string) => void, save: SaveState): void {
  try {
    write(KEY, JSON.stringify(save));
  } catch {
    return;
  }
}
