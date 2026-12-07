import type { CaseSpec } from '../core/types';

export const LIGHTHOUSE: CaseSpec = {
  id: 'lighthouse',
  title: 'The Keeper Who Vanished',
  place: 'Gullrock Light · 1:40 AM',
  par: 140,
  panels: [
    { caption: 'Gullrock Light, 1:40 AM. The lamp went dark. The keeper vanished.', focus: { x: 0.5, y: 0.46 } },
    { caption: 'Four people on the island. One wanted the light out.', focus: { x: 0.5, y: 0.5 } },
    { caption: 'Every storm leaves a trail.', focus: { x: 0.66, y: 0.5 } },
  ],
  suspects: [
    { name: 'Tobias', role: 'Apprentice', alibi: 'Claims he hauled coal in the cellar.', has: ['oil-store key'] },
    {
      name: 'Capt. Red Marlowe',
      role: 'Skipper',
      alibi: 'Says he moored his skiff in the cove.',
      has: ['signs "C."', 'paid by smugglers'],
    },
    {
      name: 'Inspector Cole',
      role: 'Harbor Inspector',
      alibi: 'Insists she audited the beacon ledger.',
      has: ['signs "C."', 'paid by smugglers', 'oil-store key'],
    },
    {
      name: 'Maud Wren',
      role: 'Keeper Sister',
      alibi: 'Swears she brewed tea in the kitchen.',
      has: ['signs "C."', 'oil-store key'],
    },
  ],
  culprit: 2,
  lights: [
    { at: { x: 0.48, y: 0.24 }, r: 0.36, rgb: [1.0, 0.76, 0.36], flicker: 'steady' },
    { at: { x: 0.78, y: 0.56 }, r: 0.28, rgb: [1.0, 0.62, 0.28], flicker: 'candle' },
    { at: { x: 0.16, y: 0.32 }, r: 0.4, rgb: [0.44, 0.78, 0.96], flicker: 'storm' },
  ],
  beats: [
    { kind: 'coldOpen' },
    { kind: 'hunt', light: 'day', pick: 8, must: 'log-page' },
    {
      kind: 'examine',
      zone: 'log-page',
      test: { game: 'shred', note: 'Douse beacon at 1:40 · bay clear · — C.' },
      reveals: { trait: 'signs "C."', line: 'The forged shutdown order is initialed "C."' },
    },
    {
      kind: 'lab',
      goal: { kind: 'unlock', locks: [8, 10, 12, 22, 26, 36, 38, 40] },
      moves: 22,
      reveals: { trait: 'paid by smugglers', line: 'Smuggler bank drafts hidden in the strongbox.' },
    },
    { kind: 'hunt', light: 'blacklight', pick: 5, must: 'rope-fibres' },
    {
      kind: 'examine',
      zone: 'rope-fibres',
      test: { game: 'tumbler' },
      reveals: { trait: 'oil-store key', line: 'Fresh brass filings from the inspector’s oil-store key.' },
    },
    { kind: 'accuse' },
  ],
  reveal: 'Inspector Harriet Cole doused the lamp for smugglers. Keeper Amos Wren is found safe in the oil store.',
};
