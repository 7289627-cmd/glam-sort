import type { CgSave } from '../core/cg-types';
import { CG_SAVE_KEY, defaultCgSave } from './cg-save';
import { loadSave, SAVE_KEY } from './save';

type Read = (k: string) => string | null;
const OLD_KEYS = [SAVE_KEY, 'glam_sort_save_v7', 'glam_sort_save_v6'];

/**
 * App 1.0 kept its save under another name. The first time 1.1 opens, stars, best score, sound and run count
 * move into the new save. Waves and palettes have no match there: 1.0 had endless waves and palettes bought with
 * points, 1.1 has numbered stages and palettes that come with the boutique. The 1.0 save itself is never touched.
 */
export function carryOverOldSave(read: Read, write: (k: string, v: string) => void): void {
  if (read(CG_SAVE_KEY) !== null || OLD_KEYS.every((k) => read(k) === null)) return;
  const old = loadSave(read);
  const save: CgSave = {
    ...defaultCgSave(),
    stars: old.stars,
    totalStarsEarned: old.stars,
    bestScore: old.bestScore,
    muted: old.muted,
    runs: old.runs,
  };
  write(CG_SAVE_KEY, JSON.stringify(save));
}
