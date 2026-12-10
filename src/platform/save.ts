import type { SaveState, ThemeId } from '../core/types';

export const SAVE_KEY = 'glam_sort_save_v8';

const isTheme = (v: unknown): v is ThemeId =>
  v === 'velvet' || v === 'rose' || v === 'sapphire' || v === 'emerald' || v === 'champagne' || v === 'berry';

export const defaultSave = (): SaveState => ({
  v: 8,
  bestScore: 0,
  bestWave: 1,
  runs: 0,
  stars: 0,
  theme: 'velvet',
  muted: false,
});

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const intOr = (v: unknown, fb: number, min = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : fb;

function parseSave(raw: string | null): SaveState {
  const fb = defaultSave();
  if (raw === null) return fb;
  try {
    const o: unknown = JSON.parse(raw);
    if (!isRec(o)) return fb;
    return {
      v: 8,
      bestScore: intOr(o['bestScore'], 0),
      bestWave: intOr(o['bestWave'], 1, 1),
      runs: intOr(o['runs'], 0),
      stars: intOr(o['stars'], 0),
      theme: isTheme(o['theme']) ? o['theme'] : 'velvet',
      muted: o['muted'] === true,
    };
  } catch {
    return fb;
  }
}

export function loadSave(read: (k: string) => string | null): SaveState {
  const raw = read(SAVE_KEY) ?? read('glam_sort_save_v7') ?? read('glam_sort_save_v6');
  return parseSave(raw);
}

export function storeSave(write: (k: string, v: string) => void, s: SaveState): void {
  write(SAVE_KEY, JSON.stringify(s));
}
