import type { CaseId, CaseSpec, ClueZone, Examine, LabGoal, Light, Panel, Suspect, SuspectIx } from '../core/types';
import { ZONES } from './zones.gen';

type PT = readonly [string, number, number];
type ST = readonly [string, string, string, readonly string[]];
type LT = readonly [number, number, number, number, number, number, Light['flicker']];
type Ex = readonly [string, Examine, string, string];
type Lb = readonly [LabGoal, number, string, string];
type Row = readonly [
  CaseId,
  string,
  string,
  number,
  readonly [PT, PT, PT],
  readonly [ST, ST, ST, ST],
  SuspectIx,
  Ex,
  Lb,
  Ex,
  string,
];
const mkP = (p: PT): Panel => ({ caption: p[0], focus: { x: p[1], y: p[2] } });
const mkS = (s: ST): Suspect => ({ name: s[0], role: s[1], alibi: s[2], has: s[3] });
const mkL = (l: LT): Light => ({ at: { x: l[0], y: l[1] }, r: l[2], rgb: [l[3], l[4], l[5]], flicker: l[6] });
function mkCase(r: Row): CaseSpec {
  const [id, title, place, par, p, s, culprit, a, lab, b, reveal] = r;
  return {
    id,
    title,
    place,
    par,
    reveal,
    culprit,
    panels: [mkP(p[0]), mkP(p[1]), mkP(p[2])],
    suspects: [mkS(s[0]), mkS(s[1]), mkS(s[2]), mkS(s[3])],
    lights: L[id].map(mkL),
    beats: [
      { kind: 'coldOpen' },
      { kind: 'hunt', light: 'day', pick: 8, must: a[0] },
      { kind: 'examine', zone: a[0], test: a[1], reveals: { trait: a[2], line: a[3] } },
      { kind: 'lab', goal: lab[0], moves: lab[1], reveals: { trait: lab[2], line: lab[3] } },
      { kind: 'hunt', light: 'blacklight', pick: 5, must: b[0] },
      { kind: 'examine', zone: b[0], test: b[1], reveals: { trait: b[2], line: b[3] } },
      { kind: 'accuse' },
    ],
  };
}
const L: Readonly<Record<CaseId, readonly LT[]>> = {
  manor: [
    [0.79, 0.39, 0.34, 1, 0.78, 0.42, 'steady'],
    [0.36, 0.52, 0.32, 1, 0.52, 0.22, 'candle'],
    [0.11, 0.34, 0.36, 0.46, 0.68, 1, 'storm'],
  ],
  express: [
    [0.5, 0.47, 0.34, 1, 0.82, 0.48, 'steady'],
    [0.78, 0.38, 0.28, 1, 0.65, 0.32, 'candle'],
    [0.19, 0.35, 0.35, 0.52, 0.74, 1, 'storm'],
  ],
  masquerade: [
    [0.5, 0.22, 0.42, 1, 0.84, 0.52, 'candle'],
    [0.82, 0.48, 0.3, 1, 0.58, 0.38, 'steady'],
    [0.16, 0.44, 0.32, 0.64, 0.52, 1, 'steady'],
  ],
  lighthouse: [
    [0.48, 0.24, 0.36, 1, 0.76, 0.36, 'steady'],
    [0.78, 0.56, 0.28, 1, 0.62, 0.28, 'candle'],
    [0.16, 0.32, 0.4, 0.44, 0.78, 0.96, 'storm'],
  ],
};
const MANOR = mkCase([
  'manor',
  'The Sleeping Billionaire',
  'Thornwick Manor · 11:52 PM',
  150,
  [
    ['Thornwick Manor, 11:52 PM. A birthday toast… then a sleep no one can wake him from.', 0.42, 0.62],
    ['Four guests. Four motives. One spiked cup of cocoa.', 0.5, 0.5],
    ['Nobody leaves this manor until the truth does.', 0.77, 0.52],
  ],
  [
    ['Celeste Thornwick', 'Heiress', 'Claims she stayed in the conservatory.', ['lavender water']],
    ['Mr. Pell', 'Butler', 'Says he locked the pantry at eleven.', ['left-handed', 'study key']],
    ['Dr. Ellery Marsh', 'Physician', 'Insists his bag never left the parlor.', ['left-handed', 'lavender water']],
    ['Victor Crane', 'Partner', 'Swears he only checked the ledger.', ['left-handed', 'lavender water', 'study key']],
  ],
  3,
  ['cocoa-cup', { game: 'dust' }, 'left-handed', 'Left-thumb print on the cocoa rim.'],
  [{ kind: 'collect', gem: 'vial', count: 14 }, 20, 'lavender water', 'Sleeping draught masked with lavender water.'],
  ['safe-print', { game: 'tumbler' }, 'study key', 'The wall safe was opened with a spare study key.'],
  'Victor Crane spiked the cocoa to steal the buyout deeds. Augustus wakes at dawn, furious and very much alive.',
]);
const EXPRESS = mkCase([
  'express',
  'Vanished Between Stations',
  'Nightingale Express · 2:10 AM',
  145,
  [
    ['The Nightingale Express, 2:10 AM. Odette Lark vanished from a locked compartment.', 0.52, 0.58],
    ['Her violin is gone. Four passengers had a reason.', 0.5, 0.5],
    ['Trains keep schedules. So do liars.', 0.8, 0.44],
  ],
  [
    ['Ambrose Kettle', 'Conductor', 'Claims he checked tickets in car one.', ['signet ring']],
    ['Margaux Fenn', 'Rival Violinist', 'Says she practiced scales until midnight.', ['green ink', 'rosin on gloves']],
    ['Felix Dorran', 'Agent', 'Insists he slept in berth four.', ['green ink', 'rosin on gloves', 'signet ring']],
    ['Hettie Pryce', 'Novelist', 'Swears she was outlining chapter nine.', ['green ink', 'signet ring']],
  ],
  2,
  [
    'torn-note',
    { game: 'shred', note: 'Baggage car · 2:15 · bring the case' },
    'green ink',
    'The rendezvous note is penned in emerald ink.',
  ],
  [
    { kind: 'unlock', locks: [10, 12, 24, 30, 36, 38] },
    20,
    'rosin on gloves',
    'Fine bow rosin dusted across the violin clasps.',
  ],
  ['handle-glow', { game: 'dust' }, 'signet ring', 'A heavy signet ring scratched the compartment latch.'],
  'Felix Dorran staged the theft to pay his debts. Odette is found safe in the baggage car with her Stradivarius.',
]);
const MASQUERADE = mkCase([
  'masquerade',
  'The Crimson Mask Heist',
  'The Aurelian Gala · Midnight',
  140,
  [
    ['The Aurelian Gala, midnight. The waltz ended. The Heart of Saffron was gone.', 0.56, 0.54],
    ['Four masks. One thief.', 0.5, 0.5],
    ['Masks hide faces. Not habits.', 0.68, 0.52],
  ],
  [
    ['The Fox', 'Art Dealer', 'Claims he never left the fountain.', ['knew the combination', 'swan-feather mask']],
    [
      'The Swan',
      'Lady Ashdown',
      'Insists she rested on the balcony.',
      ['knew the combination', 'satin gloves', 'swan-feather mask'],
    ],
    ['The Raven', 'Opera Baritone', 'Swears he sang the midnight aria.', ['knew the combination', 'satin gloves']],
    ['The Stag', 'Auctioneer', 'Says he guarded the guest ledger.', ['satin gloves']],
  ],
  1,
  ['case-lock', { game: 'tumbler' }, 'knew the combination', 'No scratch marks — the thief knew the vault dial.'],
  [{ kind: 'collect', gem: 'seal', count: 12 }, 18, 'satin gloves', 'White satin threads caught under the vault seal.'],
  [
    'dance-card',
    { game: 'shred', note: 'Meet by the velvet vault · midnight waltz' },
    'swan-feather mask',
    'A pale swan barb sealed inside the secret card.',
  ],
  'Lady Seraphine Ashdown — The Swan — hid the Heart of Saffron inside her mask lining.',
]);
const LIGHTHOUSE = mkCase([
  'lighthouse',
  'The Keeper Who Vanished',
  'Gullrock Light · 1:40 AM',
  140,
  [
    ['Gullrock Light, 1:40 AM. The lamp went dark. The keeper vanished.', 0.5, 0.46],
    ['Four people on the island. One wanted the light out.', 0.5, 0.5],
    ['Every storm leaves a trail.', 0.66, 0.5],
  ],
  [
    ['Tobias', 'Apprentice', 'Claims he hauled coal in the cellar.', ['oil-store key']],
    ['Capt. Red Marlowe', 'Skipper', 'Says he moored his skiff in the cove.', ['signs "C."', 'paid by smugglers']],
    [
      'Inspector Cole',
      'Harbor Inspector',
      'Insists she audited the beacon ledger.',
      ['signs "C."', 'paid by smugglers', 'oil-store key'],
    ],
    ['Maud Wren', 'Keeper Sister', 'Swears she brewed tea in the kitchen.', ['signs "C."', 'oil-store key']],
  ],
  2,
  [
    'log-page',
    { game: 'shred', note: 'Douse beacon at 1:40 · bay clear · — C.' },
    'signs "C."',
    'The forged shutdown order is initialed "C."',
  ],
  [
    { kind: 'unlock', locks: [8, 10, 12, 22, 26, 36, 38, 40] },
    22,
    'paid by smugglers',
    'Smuggler bank drafts hidden in the strongbox.',
  ],
  ['rope-fibres', { game: 'tumbler' }, 'oil-store key', 'Fresh brass filings from the inspector’s oil-store key.'],
  'Inspector Harriet Cole doused the lamp for smugglers. Keeper Amos Wren is found safe in the oil store.',
]);
export const CASES: readonly [CaseSpec, CaseSpec, CaseSpec, CaseSpec] = [MANOR, EXPRESS, MASQUERADE, LIGHTHOUSE];
const BY_ID: Readonly<Record<CaseId, CaseSpec>> = {
  manor: MANOR,
  express: EXPRESS,
  masquerade: MASQUERADE,
  lighthouse: LIGHTHOUSE,
};
export const caseById = (id: CaseId): CaseSpec => BY_ID[id];
export const zonesFor = (id: CaseId): readonly ClueZone[] => ZONES[id];
