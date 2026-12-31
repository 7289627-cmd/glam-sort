import { BOUTIQUE_STATIONS, defaultBoutiqueLevels } from '../core/cg-boutique';
import type { BoutiqueLevels } from '../core/cg-boutique';
import type { CgSave } from '../core/cg-types';
import type { ThemeId } from '../core/types';

/** The boards in play. They are the last few minutes, not progress. */
export const BOARDS_KEY = 'glam_sort_cg_boards_v1';
export const CG_SAVE_KEY = 'glam_sort_cg_save_v9';

const isTheme = (v: unknown): v is ThemeId =>
  v === 'velvet' || v === 'rose' || v === 'sapphire' || v === 'emerald' || v === 'champagne' || v === 'berry';

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const intOr = (v: unknown, fb: number, min = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : fb;

export const defaultCgSave = (): CgSave => ({
  bonus: { undo: 0, magnet: 0, shuffle: 0 },
  v: 9,
  tag: '',
  bestScore: 0,
  unlockedStage: 1,
  stageStars: {},
  stars: 0,
  totalStarsEarned: 0,
  boutique: defaultBoutiqueLevels(),
  dailyDoneDay: '',
  dailyStreak: 0,
  dailyBest: 0,
  winStreak: 0,
  losses: 0,
  theme: 'velvet',
  musicOff: false,
  effectsOff: false,
  muted: false,
  runs: 0,
});

function parseBoutique(raw: unknown): BoutiqueLevels {
  const base = defaultBoutiqueLevels();
  if (!isRec(raw)) return base;
  return {
    chandelier: Math.min(3, intOr(raw['chandelier'], 0)),
    espresso: Math.min(3, intOr(raw['espresso'], 0)),
    perfume: Math.min(3, intOr(raw['perfume'], 0)),
    handbag: Math.min(3, intOr(raw['handbag'], 0)),
    vanity: Math.min(3, intOr(raw['vanity'], 0)),
    crown: Math.min(3, intOr(raw['crown'], 0)),
  };
}

function parseStageStars(raw: unknown): Readonly<Record<string, number>> {
  if (!isRec(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    const n = Math.min(3, intOr(v, 0));
    if (n > 0) out[k] = n;
  }
  return out;
}

export function loadCgSave(read: (k: string) => string | null): CgSave {
  const raw = read(CG_SAVE_KEY);
  const fb = defaultCgSave();
  if (raw === null) return fb;
  try {
    const o: unknown = JSON.parse(raw);
    if (!isRec(o)) return fb;
    const bonus = isRec(o['bonus']) ? o['bonus'] : {};
    const boutique = parseBoutique(o['boutique']);
    const minTotal = BOUTIQUE_STATIONS.reduce((s, st) => s + boutique[st.id], 0);
    return {
      bonus: { undo: intOr(bonus['undo'], 0), magnet: intOr(bonus['magnet'], 0), shuffle: intOr(bonus['shuffle'], 0) },
      v: 9,
      tag: typeof o['tag'] === 'string' ? o['tag'] : '',
      bestScore: intOr(o['bestScore'], 0),
      unlockedStage: intOr(o['unlockedStage'], 1, 1),
      stageStars: parseStageStars(o['stageStars']),
      stars: intOr(o['stars'], 0),
      totalStarsEarned: Math.max(minTotal, intOr(o['totalStarsEarned'], 0)),
      boutique,
      dailyDoneDay: typeof o['dailyDoneDay'] === 'string' ? o['dailyDoneDay'] : '',
      dailyStreak: intOr(o['dailyStreak'], 0),
      dailyBest: Math.max(intOr(o['dailyStreak'], 0), intOr(o['dailyBest'], 0)),
      winStreak: intOr(o['winStreak'], 0),
      losses: intOr(o['losses'], 0),
      theme: isTheme(o['theme']) ? o['theme'] : 'velvet',
      musicOff: o['musicOff'] === true,
      effectsOff: o['effectsOff'] === true,
      muted: o['muted'] === true,
      runs: intOr(o['runs'], 0),
    };
  } catch {
    return fb;
  }
}
