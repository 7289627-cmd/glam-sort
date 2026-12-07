import type { CaseSpec } from '../core/types';

export const MASQUERADE: CaseSpec = {
  id: 'masquerade',
  title: 'The Crimson Mask Heist',
  place: 'The Aurelian Gala · Midnight',
  par: 140,
  panels: [
    {
      caption: 'The Aurelian Gala, midnight. The waltz ended. The Heart of Saffron was gone.',
      focus: { x: 0.56, y: 0.54 },
    },
    { caption: 'Four masks. One thief.', focus: { x: 0.5, y: 0.5 } },
    { caption: 'Masks hide faces. Not habits.', focus: { x: 0.68, y: 0.52 } },
  ],
  suspects: [
    {
      name: 'The Fox',
      role: 'Art Dealer',
      alibi: 'Claims he never left the champagne fountain.',
      has: ['knew the combination', 'swan-feather mask'],
    },
    {
      name: 'The Swan',
      role: 'Lady Ashdown',
      alibi: 'Insists she rested on the balcony.',
      has: ['knew the combination', 'satin gloves', 'swan-feather mask'],
    },
    {
      name: 'The Raven',
      role: 'Opera Baritone',
      alibi: 'Swears he sang the midnight aria.',
      has: ['knew the combination', 'satin gloves'],
    },
    { name: 'The Stag', role: 'Auctioneer', alibi: 'Says he guarded the guest ledger.', has: ['satin gloves'] },
  ],
  culprit: 1,
  lights: [
    { at: { x: 0.5, y: 0.22 }, r: 0.42, rgb: [1.0, 0.84, 0.52], flicker: 'candle' },
    { at: { x: 0.82, y: 0.48 }, r: 0.3, rgb: [1.0, 0.58, 0.38], flicker: 'steady' },
    { at: { x: 0.16, y: 0.44 }, r: 0.32, rgb: [0.64, 0.52, 1.0], flicker: 'steady' },
  ],
  beats: [
    { kind: 'coldOpen' },
    { kind: 'hunt', light: 'day', pick: 8, must: 'case-lock' },
    {
      kind: 'examine',
      zone: 'case-lock',
      test: { game: 'tumbler' },
      reveals: { trait: 'knew the combination', line: 'No scratch marks — the thief knew the vault dial.' },
    },
    {
      kind: 'lab',
      goal: { kind: 'collect', gem: 'seal', count: 12 },
      moves: 18,
      reveals: { trait: 'satin gloves', line: 'White satin threads caught under the vault seal.' },
    },
    { kind: 'hunt', light: 'blacklight', pick: 5, must: 'dance-card' },
    {
      kind: 'examine',
      zone: 'dance-card',
      test: { game: 'shred', note: 'Meet by the velvet vault · midnight waltz' },
      reveals: { trait: 'swan-feather mask', line: 'A pale swan barb sealed inside the secret card.' },
    },
    { kind: 'accuse' },
  ],
  reveal: 'Lady Seraphine Ashdown — The Swan — hid the Heart of Saffron inside her mask lining.',
};
