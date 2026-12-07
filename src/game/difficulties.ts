import type { Difficulty, DifficultyConfig } from '../content/types';

export const DIFFICULTIES: Record<Difficulty, DifficultyConfig> = {
  rookie: {
    id: 'rookie',
    name: 'Rookie (Story)',
    subtitle: 'Icon + Name · No Timer · Chill Comedy',
    clueDisplay: 'icon_name',
    requiredClues: 6,
    misclickScorePenalty: 0,
    misclickTimePenaltyS: 0,
    dizzyThreshold: 5,
    dizzyDurationS: 1.5,
    wrongAccusationFails: false,
    dpMultiplier: 1.0,
    requiresHow: false,
    requiresWhy: false,
    collarHint: 'spotlight',
  },
  classic: {
    id: 'classic',
    name: 'Classic Sleuth',
    subtitle: 'Silhouettes · Par Time · Who + How',
    clueDisplay: 'silhouette',
    requiredClues: 8,
    misclickScorePenalty: 10,
    misclickTimePenaltyS: 0,
    dizzyThreshold: 3,
    dizzyDurationS: 2.0,
    wrongAccusationFails: false,
    dpMultiplier: 1.25,
    requiresHow: true,
    requiresWhy: false,
    collarHint: 'wanted',
  },
  mastermind: {
    id: 'mastermind',
    name: 'Mastermind',
    subtitle: 'Cryptic Riddles · Hard Timer · Who + How + Why',
    clueDisplay: 'riddle',
    requiredClues: 10,
    misclickScorePenalty: 20,
    misclickTimePenaltyS: 5,
    dizzyThreshold: 3,
    dizzyDurationS: 2.6,
    wrongAccusationFails: true,
    dpMultiplier: 1.75,
    requiresHow: true,
    requiresWhy: true,
    collarHint: 'decoys',
  },
  daily: {
    id: 'daily',
    name: 'Daily Chaos',
    subtitle: 'Seeded Daily Remix + Wild Chaos Modifier · 2× DP',
    clueDisplay: 'silhouette',
    requiredClues: 8,
    misclickScorePenalty: 15,
    misclickTimePenaltyS: 4,
    dizzyThreshold: 3,
    dizzyDurationS: 2.2,
    wrongAccusationFails: true,
    dpMultiplier: 2.0,
    requiresHow: true,
    requiresWhy: false,
    collarHint: 'wanted',
  },
};

export const RANKS = [
  { name: 'Rookie', clout: 0, badge: '📎' },
  { name: 'Gumshoe', clout: 500, badge: '👟' },
  { name: 'Sleuth', clout: 1500, badge: '🔍' },
  { name: 'Inspector', clout: 3500, badge: '🕵️' },
  { name: 'Chief Inspector', clout: 7000, badge: '🏅' },
  { name: 'Mastermind', clout: 12000, badge: '👑' },
];

export function getRankForClout(clout: number) {
  let best = RANKS[0];
  for (const r of RANKS) {
    if (clout >= r.clout) best = r;
  }
  return best;
}
