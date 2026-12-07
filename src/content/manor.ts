import type { CaseSpec } from '../core/types';

export const MANOR: CaseSpec = {
  id: 'manor',
  title: 'The Sleeping Billionaire',
  place: 'Thornwick Manor · 11:52 PM',
  par: 150,
  panels: [
    {
      caption: 'Thornwick Manor, 11:52 PM. A birthday toast… then a sleep no one can wake him from.',
      focus: { x: 0.42, y: 0.62 },
    },
    { caption: 'Four guests. Four motives. One spiked cup of cocoa.', focus: { x: 0.5, y: 0.5 } },
    { caption: 'Nobody leaves this manor until the truth does.', focus: { x: 0.77, y: 0.52 } },
  ],
  suspects: [
    {
      name: 'Celeste Thornwick',
      role: 'Heiress',
      alibi: 'Claims she stayed in the conservatory.',
      has: ['lavender water'],
    },
    {
      name: 'Mr. Pell',
      role: 'Butler',
      alibi: 'Says he locked the pantry at eleven.',
      has: ['left-handed', 'study key'],
    },
    {
      name: 'Dr. Ellery Marsh',
      role: 'Physician',
      alibi: 'Insists his bag never left the parlor.',
      has: ['left-handed', 'lavender water'],
    },
    {
      name: 'Victor Crane',
      role: 'Partner',
      alibi: 'Swears he only checked the ledger.',
      has: ['left-handed', 'lavender water', 'study key'],
    },
  ],
  culprit: 3,
  lights: [
    { at: { x: 0.79, y: 0.39 }, r: 0.34, rgb: [1.0, 0.78, 0.42], flicker: 'steady' },
    { at: { x: 0.36, y: 0.52 }, r: 0.32, rgb: [1.0, 0.52, 0.22], flicker: 'candle' },
    { at: { x: 0.11, y: 0.34 }, r: 0.36, rgb: [0.46, 0.68, 1.0], flicker: 'storm' },
  ],
  beats: [
    { kind: 'coldOpen' },
    { kind: 'hunt', light: 'day', pick: 8, must: 'cocoa-cup' },
    {
      kind: 'examine',
      zone: 'cocoa-cup',
      test: { game: 'dust' },
      reveals: { trait: 'left-handed', line: 'Left-thumb print on the cocoa rim.' },
    },
    {
      kind: 'lab',
      goal: { kind: 'collect', gem: 'vial', count: 14 },
      moves: 20,
      reveals: { trait: 'lavender water', line: 'Sleeping draught masked with lavender water.' },
    },
    { kind: 'hunt', light: 'blacklight', pick: 5, must: 'safe-print' },
    {
      kind: 'examine',
      zone: 'safe-print',
      test: { game: 'tumbler' },
      reveals: { trait: 'study key', line: 'The wall safe was opened with a spare study key.' },
    },
    { kind: 'accuse' },
  ],
  reveal:
    'Victor Crane spiked the cocoa to steal the buyout deeds. Augustus wakes at dawn, furious and very much alive.',
};
