import type { Charges, SaveState, Stars, ThemeId } from '../core/types';

export const SAVE_KEY = 'glam_sort_save_v6';

const isTheme = (v: unknown): v is ThemeId =>
  v === 'velvet' || v === 'rose' || v === 'sapphire' || v === 'emerald' || v === 'champagne' || v === 'berry';

export const defaultSave = (): SaveState => ({
  v: 6,
  level: 1,
  bestScore: 0,
  coins: 0,
  winStreak: 0,
  charges: { undo: 3, magnet: 2, shuffle: 2 },
  stars: {},
  theme: 'velvet',
  unlockedThemes: ['velvet'],
  chestsClaimed: 0,
  dailyDay: 1,
  lastDailyDate: '',
  lastChallengeDate: '',
  muted: false,
});

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const intOr = (v: unknown, fb: number, min = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : fb;
const strOr = (v: unknown, fb: string): string => (typeof v === 'string' ? v.slice(0, 16) : fb);

function parseCharges(v: unknown, fb: Charges): Charges {
  if (!isRec(v)) return fb;
  return {
    undo: intOr(v['undo'], fb.undo),
    magnet: intOr(v['magnet'], fb.magnet),
    shuffle: intOr(v['shuffle'], fb.shuffle),
  };
}

function parseStars(v: unknown): Readonly<Record<string, Stars>> {
  if (!isRec(v)) return {};
  const out: Record<string, Stars> = {};
  for (const [k, val] of Object.entries(v)) {
    if (val === 1 || val === 2 || val === 3) out[k] = val;
  }
  return out;
}

function parseThemes(v: unknown): readonly ThemeId[] {
  if (!Array.isArray(v)) return ['velvet'];
  const valid = v.filter(isTheme);
  return valid.includes('velvet') ? valid : ['velvet', ...valid];
}

export function parseSave(raw: unknown): SaveState {
  const fb = defaultSave();
  if (!isRec(raw) || (raw['v'] !== 6 && raw['v'] !== 5 && raw['v'] !== 4)) return fb;
  const unlockedThemes = parseThemes(raw['unlockedThemes']);
  const theme = isTheme(raw['theme']) && unlockedThemes.includes(raw['theme']) ? raw['theme'] : 'velvet';
  return {
    v: 6,
    level: intOr(raw['level'], fb.level, 1),
    bestScore: intOr(raw['bestScore'], fb.bestScore),
    coins: intOr(raw['coins'], fb.coins),
    winStreak: intOr(raw['winStreak'], fb.winStreak),
    charges: parseCharges(raw['charges'], fb.charges),
    stars: parseStars(raw['stars']),
    theme,
    unlockedThemes,
    chestsClaimed: intOr(raw['chestsClaimed'], fb.chestsClaimed),
    dailyDay: Math.min(7, intOr(raw['dailyDay'], fb.dailyDay, 1)),
    lastDailyDate: strOr(raw['lastDailyDate'], ''),
    lastChallengeDate: strOr(raw['lastChallengeDate'], ''),
    muted: raw['muted'] === true,
  };
}

export function loadSave(read: (k: string) => string | null): SaveState {
  try {
    const raw = read(SAVE_KEY) ?? read('glam_sort_save_v5') ?? read('glam_sort_save_v4');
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
