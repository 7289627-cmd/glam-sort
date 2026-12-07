import type { CaseSpec } from '../core/types';

export const EXPRESS: CaseSpec = {
  id: 'express',
  title: 'Vanished Between Stations',
  place: 'Nightingale Express · 2:10 AM',
  par: 145,
  panels: [
    {
      caption: 'The Nightingale Express, 2:10 AM. Odette Lark vanished from a locked compartment.',
      focus: { x: 0.52, y: 0.58 },
    },
    { caption: 'Her violin is gone. Four passengers had a reason.', focus: { x: 0.5, y: 0.5 } },
    { caption: 'Trains keep schedules. So do liars.', focus: { x: 0.72, y: 0.54 } },
  ],
  suspects: [
    { name: 'Ambrose Kettle', role: 'Conductor', alibi: 'Claims he checked tickets in car one.', has: ['signet ring'] },
    {
      name: 'Margaux Fenn',
      role: 'Rival Violinist',
      alibi: 'Says she practiced scales until midnight.',
      has: ['green ink', 'rosin on gloves'],
    },
    {
      name: 'Felix Dorran',
      role: 'Agent',
      alibi: 'Insists he slept in berth four.',
      has: ['green ink', 'rosin on gloves', 'signet ring'],
    },
    {
      name: 'Hettie Pryce',
      role: 'Novelist',
      alibi: 'Swears she was outlining chapter nine.',
      has: ['green ink', 'signet ring'],
    },
  ],
  culprit: 2,
  lights: [
    { at: { x: 0.45, y: 0.25 }, r: 0.34, rgb: [1.0, 0.82, 0.48], flicker: 'steady' },
    { at: { x: 0.78, y: 0.48 }, r: 0.28, rgb: [1.0, 0.65, 0.32], flicker: 'candle' },
    { at: { x: 0.14, y: 0.36 }, r: 0.35, rgb: [0.52, 0.74, 1.0], flicker: 'storm' },
  ],
  beats: [
    { kind: 'coldOpen' },
    { kind: 'hunt', light: 'day', pick: 8, must: 'torn-note' },
    {
      kind: 'examine',
      zone: 'torn-note',
      test: { game: 'shred', note: 'Baggage car · 2:15 · bring the case' },
      reveals: { trait: 'green ink', line: 'The rendezvous note is penned in emerald fountain ink.' },
    },
    {
      kind: 'lab',
      goal: { kind: 'unlock', locks: [10, 12, 24, 30, 36, 38] },
      moves: 20,
      reveals: { trait: 'rosin on gloves', line: 'Fine bow rosin dusted across the violin clasps.' },
    },
    { kind: 'hunt', light: 'blacklight', pick: 5, must: 'handle-glow' },
    {
      kind: 'examine',
      zone: 'handle-glow',
      test: { game: 'dust' },
      reveals: { trait: 'signet ring', line: 'A heavy signet ring scratched the compartment latch.' },
    },
    { kind: 'accuse' },
  ],
  reveal:
    'Felix Dorran staged the theft to pay his debts. Odette is found safe in the baggage car with her Stradivarius.',
};
