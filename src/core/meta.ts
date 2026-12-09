import type { BoosterId, SaveState, ThemeId } from './types';

export type ThemeSpec = {
  readonly id: ThemeId;
  readonly name: string;
  readonly unlockScore: number;
  readonly swatch: string;
};

export type RunTier = {
  readonly name: string;
  readonly goal: number;
  readonly reward: BoosterId;
};

export const THEMES: readonly ThemeSpec[] = [
  { id: 'velvet', name: 'Royal Plum', unlockScore: 0, swatch: '#4b1a6b' },
  { id: 'rose', name: 'Rose Quartz', unlockScore: 1500, swatch: '#c73a76' },
  { id: 'sapphire', name: 'Midnight Blue', unlockScore: 3500, swatch: '#1d4d8f' },
  { id: 'emerald', name: 'Emerald VIP', unlockScore: 6500, swatch: '#0e6b54' },
  { id: 'champagne', name: 'Gold Suite', unlockScore: 10000, swatch: '#9c6419' },
  { id: 'berry', name: 'Ruby Gala', unlockScore: 15000, swatch: '#7a113b' },
];

export const RUN_TIERS: readonly RunTier[] = [
  { name: 'WARM UP', goal: 700, reward: 'magnet' },
  { name: 'CHIC', goal: 1800, reward: 'undo' },
  { name: 'GLAM', goal: 3400, reward: 'shuffle' },
  { name: 'ICON', goal: 5600, reward: 'magnet' },
  { name: 'DIVA', goal: 8600, reward: 'undo' },
  { name: 'ROYAL', goal: 12500, reward: 'shuffle' },
  { name: 'LEGEND', goal: 17500, reward: 'magnet' },
  { name: 'MYTHIC', goal: 24000, reward: 'magnet' },
];

export function tierAt(index: number): RunTier {
  const fixed = RUN_TIERS[index];
  if (fixed) return fixed;
  const last = RUN_TIERS[RUN_TIERS.length - 1] ?? { name: 'MYTHIC', goal: 24000, reward: 'magnet' };
  const extra = index - (RUN_TIERS.length - 1);
  const rewards: readonly BoosterId[] = ['magnet', 'undo', 'shuffle'];
  return {
    name: `MYTHIC +${extra}`,
    goal: last.goal + extra * 7500,
    reward: rewards[extra % rewards.length] ?? 'magnet',
  };
}

export function tierIndexForScore(score: number): number {
  let i = 0;
  while (score >= tierAt(i).goal) i += 1;
  return i;
}

export type BarProgress = {
  readonly tierName: string;
  readonly pct: number;
  readonly nextGoal: number;
  readonly toBest: number;
  readonly beatingBest: boolean;
  readonly bestPinPct: number | null;
};

export function runBarProgress(score: number, tierIdx: number, prevBest: number): BarProgress {
  const cur = tierAt(tierIdx);
  const floor = tierIdx > 0 ? tierAt(tierIdx - 1).goal : 0;
  const span = Math.max(1, cur.goal - floor);
  const pct = Math.max(0, Math.min(100, ((score - floor) / span) * 100));
  const beatingBest = prevBest > 0 && score > prevBest;
  const toBest = prevBest > score ? prevBest - score : 0;
  const bestInSpan = prevBest > floor && prevBest <= cur.goal;
  const bestPinPct = bestInSpan ? Math.round(((prevBest - floor) / span) * 100) : null;
  return { tierName: cur.name, pct, nextGoal: cur.goal, toBest, beatingBest, bestPinPct };
}

export const themeUnlocked = (save: SaveState, id: ThemeId): boolean => {
  const spec = THEMES.find((t) => t.id === id);
  return spec !== undefined && save.bestScore >= spec.unlockScore;
};
