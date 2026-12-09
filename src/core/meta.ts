import type { BoosterId, FxEvent, GameState, SaveState, Stars, StepResult, ThemeId } from './types';

export type ThemeSpec = Readonly<{ id: ThemeId; name: string; price: number; swatch: string }>;
export type DailyGift = Readonly<{ day: number; coins: number; booster?: BoosterId; label: string }>;

export const STAR_CHEST_STEP = 9;

export const THEMES: readonly ThemeSpec[] = [
  { id: 'velvet', name: 'Royal Plum', price: 0, swatch: '#4b1a6b' },
  { id: 'rose', name: 'Rose Quartz', price: 250, swatch: '#c73a76' },
  { id: 'sapphire', name: 'Starlight Blue', price: 450, swatch: '#1d4d8f' },
  { id: 'emerald', name: 'Emerald VIP', price: 700, swatch: '#0e6b54' },
  { id: 'champagne', name: 'Gold Penthouse', price: 1000, swatch: '#9c6419' },
  { id: 'berry', name: 'Ruby Gala', price: 1400, swatch: '#7a113b' },
];

export const BOOSTER_PRICE: Readonly<Record<BoosterId, number>> = {
  undo: 120,
  magnet: 180,
  shuffle: 120,
};

export const DAILY_GIFTS: readonly DailyGift[] = [
  { day: 1, coins: 100, label: '+100' },
  { day: 2, coins: 120, booster: 'undo', label: '+1 Undo' },
  { day: 3, coins: 160, label: '+160' },
  { day: 4, coins: 180, booster: 'shuffle', label: '+1 Shuffle' },
  { day: 5, coins: 240, label: '+240' },
  { day: 6, coins: 260, booster: 'magnet', label: '+1 Magnet' },
  { day: 7, coins: 450, booster: 'magnet', label: 'MEGA PACK' },
];

export const streakStartCharge = (winStreak: number): number => Math.min(3, Math.max(0, winStreak));

export function streakCoinMult(winStreak: number): number {
  if (winStreak >= 3) return 1.5;
  if (winStreak === 2) return 1.3;
  return winStreak === 1 ? 1.15 : 1;
}

export function totalStars(save: SaveState): number {
  let sum = 0;
  for (const v of Object.values(save.stars)) sum += v;
  return sum;
}

export function starChestReady(save: SaveState): boolean {
  return totalStars(save) >= (save.chestsClaimed + 1) * STAR_CHEST_STEP;
}

export function starChestProgress(save: SaveState): number {
  if (starChestReady(save)) return STAR_CHEST_STEP;
  return Math.max(0, totalStars(save) - save.chestsClaimed * STAR_CHEST_STEP);
}

export const canClaimDaily = (save: SaveState, today: string): boolean => save.lastDailyDate !== today;

export function dateSeed(today: string): number {
  let h = 2166136261;
  for (let i = 0; i < today.length; i += 1) {
    h ^= today.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function handleSelectTheme(s: GameState, id: ThemeId): StepResult {
  if (s.save.unlockedThemes.includes(id)) {
    return { state: { ...s, save: { ...s.save, theme: id } }, fx: [] };
  }
  const spec = THEMES.find((t) => t.id === id);
  if (!spec || s.save.coins < spec.price) return { state: s, fx: [] };
  const save: SaveState = {
    ...s.save,
    coins: s.save.coins - spec.price,
    theme: id,
    unlockedThemes: [...s.save.unlockedThemes, id],
  };
  return { state: { ...s, save }, fx: [{ kind: 'win' }] };
}

export function handleBuyBooster(s: GameState, id: BoosterId): StepResult {
  const cost = BOOSTER_PRICE[id];
  if (s.save.coins < cost) return { state: s, fx: [] };
  const charges = { ...s.save.charges, [id]: s.save.charges[id] + 1 };
  return { state: { ...s, save: { ...s.save, coins: s.save.coins - cost, charges } }, fx: [{ kind: 'bonusMagnet' }] };
}

const CHEST_BOOSTERS: readonly BoosterId[] = ['magnet', 'undo', 'shuffle'];

export function handleOpenStarChest(s: GameState): StepResult {
  if (!starChestReady(s.save)) return { state: s, fx: [] };
  const coins = 160 + s.save.chestsClaimed * 30;
  const booster = CHEST_BOOSTERS[s.save.chestsClaimed % CHEST_BOOSTERS.length] ?? 'magnet';
  const charges = { ...s.save.charges, [booster]: s.save.charges[booster] + 1 };
  const save: SaveState = {
    ...s.save,
    coins: s.save.coins + coins,
    charges,
    chestsClaimed: s.save.chestsClaimed + 1,
  };
  return {
    state: { ...s, save, modal: { kind: 'chest', coins, booster, doubled: false } },
    fx: [{ kind: 'win' }],
  };
}

export function handleDoubleChest(s: GameState): StepResult {
  if (s.modal.kind !== 'chest' || s.modal.doubled) return { state: s, fx: [] };
  const b = s.modal.booster;
  const charges = { ...s.save.charges, [b]: s.save.charges[b] + 1 };
  const save: SaveState = { ...s.save, coins: s.save.coins + s.modal.coins, charges };
  return {
    state: { ...s, save, modal: { ...s.modal, coins: s.modal.coins * 2, doubled: true } },
    fx: [{ kind: 'win' }],
  };
}

export function handleClaimDaily(s: GameState, doubled: boolean): StepResult {
  if (!canClaimDaily(s.save, s.today)) return { state: s, fx: [] };
  const idx = Math.min(DAILY_GIFTS.length - 1, Math.max(0, s.save.dailyDay - 1));
  const gift = DAILY_GIFTS[idx] ?? DAILY_GIFTS[0];
  if (!gift) return { state: s, fx: [] };
  const mult = doubled ? 2 : 1;
  const charges =
    gift.booster !== undefined
      ? { ...s.save.charges, [gift.booster]: s.save.charges[gift.booster] + mult }
      : s.save.charges;
  const nextDay = s.save.dailyDay >= 7 ? 1 : s.save.dailyDay + 1;
  const save: SaveState = {
    ...s.save,
    coins: s.save.coins + gift.coins * mult,
    charges,
    dailyDay: nextDay,
    lastDailyDate: s.today,
  };
  return { state: { ...s, save }, fx: [{ kind: 'win' }] };
}

const calcStars = (revived: boolean, combo: number): Stars => (!revived && combo >= 2 ? 3 : 2);
const maxStars = (a: Stars, b: Stars | undefined): Stars => (b === undefined || a >= b ? a : b);

function buildWinSave(s: GameState, stars: Stars, bonus: number, chestBonus: boolean): SaveState {
  const charges = chestBonus ? { ...s.save.charges, magnet: s.save.charges.magnet + 1 } : s.save.charges;
  const key = String(s.spec.level);
  const nextStars = s.dailyMode ? s.save.stars : { ...s.save.stars, [key]: maxStars(stars, s.save.stars[key]) };
  return {
    ...s.save,
    level: s.dailyMode ? s.save.level : Math.max(s.save.level, s.spec.level + 1),
    bestScore: Math.max(s.save.bestScore, s.score),
    coins: s.save.coins + bonus,
    winStreak: s.save.winStreak + 1,
    charges,
    stars: nextStars,
    lastChallengeDate: s.dailyMode ? s.today : s.save.lastChallengeDate,
  };
}

export function finishStage(s: GameState, prevBest: number, fx: FxEvent[]): StepResult {
  const stars = calcStars(s.revived, s.combo);
  const chestBonus = !s.dailyMode && s.spec.chest === true && s.save.stars[String(s.spec.level)] === undefined;
  const base = s.dailyMode ? 150 : 60 + s.spec.level * 20 + stars * 15 + (chestBonus ? 120 : 0);
  const coins = Math.round(base * streakCoinMult(s.save.winStreak));
  const save = buildWinSave(s, stars, coins, chestBonus);
  fx.push({ kind: 'win' });
  const modal = {
    kind: 'win' as const,
    stars,
    coins,
    doubled: false,
    isBest: s.score > prevBest,
    chestBonus,
    dailyWin: s.dailyMode,
  };
  return { state: { ...s, save, modal }, fx };
}
