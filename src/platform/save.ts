import type { Charges, SaveState } from '../core/types';

export const SAVE_KEY = 'glam_sort_save_v4';

export const defaultSave = (): SaveState => ({
  v: 4,
  level: 1,
  bestScore: 0,
  coins: 0,
  charges: { undo: 3, magnet: 2, shuffle: 2 },
  muted: false,
});

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const intOr = (v: unknown, fb: number, min = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : fb;

function parseCharges(v: unknown, fb: Charges): Charges {
  if (!isRec(v)) return fb;
  return {
    undo: intOr(v['undo'], fb.undo),
    magnet: intOr(v['magnet'], fb.magnet),
    shuffle: intOr(v['shuffle'], fb.shuffle),
  };
}

export function parseSave(raw: unknown): SaveState {
  const fb = defaultSave();
  if (!isRec(raw) || raw['v'] !== 4) return fb;
  return {
    v: 4,
    level: intOr(raw['level'], fb.level, 1),
    bestScore: intOr(raw['bestScore'], fb.bestScore),
    coins: intOr(raw['coins'], fb.coins),
    charges: parseCharges(raw['charges'], fb.charges),
    muted: raw['muted'] === true,
  };
}

export function loadSave(read: (k: string) => string | null): SaveState {
  try {
    const raw = read(SAVE_KEY);
    return raw !== null ? parseSave(JSON.parse(raw)) : defaultSave();
  } catch {
    return defaultSave();
  }
}

export function storeSave(write: (k: string, v: string) => void, s: SaveState): void {
  try {
    write(SAVE_KEY, JSON.stringify(s));
  } catch {
    // Ignore quota errors in sandboxed iframes
  }
}
