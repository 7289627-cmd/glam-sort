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
      { kind: 'hunt', light: 'day', pick: 6, must: a[0] },
      { kind: 'examine', zone: a[0], test: a[1], reveals: { trait: a[2], line: a[3] } },
      { kind: 'lab', goal: lab[0], moves: lab[1], reveals: { trait: lab[2], line: lab[3] } },
      { kind: 'hunt', light: 'blacklight', pick: 4, must: b[0] },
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
  'The Fainting Billionaire',
  'Thornwick Penthouse · 11:52 PM',
  130,
  [
    ['One dramatic sip of cocoa… and Augustus flopped out cold, cucumbers still on!', 0.45, 0.6],
    ['Four glam guests. Four spicy alibis. One wildly spiked cup of cocoa.', 0.5, 0.5],
    ['Pip & Biscuit are on the scene! Nobody leaves until we spill the tea.', 0.42, 0.5],
  ],
  [
    ['Celeste Thornwick', 'Glam Heiress', 'Swears she did skincare in the sunroom.', ['lavender water']],
    ['Mr. Pell', 'Dramatic Butler', 'Claims he polished spoons since eleven.', ['left-handed', 'study key']],
    ['Dr. Ellery Marsh', 'Chic Physician', 'Insists her tonic bag stayed with her.', ['left-handed', 'lavender water']],
    [
      'Victor Crane',
      'Smug Partner',
      'Says he only peeked at the ledger.',
      ['left-handed', 'lavender water', 'study key'],
    ],
  ],
  3,
  ['cocoa-cup', { game: 'dust' }, 'left-handed', 'Left-thumb print on the cocoa rim!'],
  [{ kind: 'collect', gem: 'vial', count: 14 }, 20, 'lavender water', 'Spa sleeping fizz masked with lavender!'],
  ['safe-print', { game: 'tumbler' }, 'study key', 'The pink safe opened with a spare study key!'],
  'BUSTED! Victor Crane spiked the cocoa to swipe the deeds — Augustus wakes up furious his cucumber slices fell off!',
]);
const EXPRESS = mkCase([
  'express',
  'Diva on the Alpine Express',
  'Pink Alpine Express · 2:10 AM',
  125,
  [
    ['Pink Alpine Express, 2:10 AM. Star violinist Odette vanished — leaving her boa!', 0.52, 0.56],
    ['Her priceless Stradivarius is missing. Four glamorous suspects aboard!', 0.5, 0.5],
    ['Trains keep schedules, darling. So do sneaky drama queens!', 0.46, 0.52],
  ],
  [
    ['Ambrose Kettle', 'Quirky Conductor', 'Punched VIP tickets in car one.', ['signet ring']],
    ['Margaux Fenn', 'Rival Violinist', 'Practiced high notes till midnight.', ['green ink', 'rosin on gloves']],
    ['Felix Dorran', 'Flashy Agent', 'Claims he slept in berth four.', ['green ink', 'rosin on gloves', 'signet ring']],
    ['Hettie Pryce', 'Mystery Novelist', 'Swears she plotted chapter nine.', ['green ink', 'signet ring']],
  ],
  2,
  ['torn-note', { game: 'shred', note: 'Baggage car · 2:15 · bring case' }, 'green ink', 'Note penned in emerald ink!'],
  [{ kind: 'unlock', locks: [10, 12, 24, 30, 36, 38] }, 20, 'rosin on gloves', 'Sparkly bow rosin on the clasps!'],
  ['handle-glow', { game: 'dust' }, 'signet ring', 'Chunky gold signet ring scratched the latch!'],
  'BUSTED! Felix Dorran staged the heist to pay his tab — Odette is sipping cocoa safely in the baggage car!',
]);
const MASQUERADE = mkCase([
  'masquerade',
  'The Sparkle Mask Heist',
  'Aurelian Rooftop Gala · Midnight',
  120,
  [
    ['Aurelian Gala, midnight. Confetti fell — and the Saffron diamond vanished!', 0.54, 0.54],
    ['Four fabulous masks. One sparkly jewel thief.', 0.5, 0.5],
    ['Masks hide faces, sweetie — never glittery evidence!', 0.5, 0.52],
  ],
  [
    ['The Fox', 'Art Dealer', 'Never left the chocolate fountain.', ['knew the combination', 'swan-feather mask']],
    [
      'The Swan',
      'Lady Ashdown',
      'Took selfies on the balcony.',
      ['knew the combination', 'satin gloves', 'swan-feather mask'],
    ],
    ['The Raven', 'Opera Star', 'Swears he nailed the midnight high C.', ['knew the combination', 'satin gloves']],
    ['The Stag', 'Auctioneer', 'Says he guarded the VIP guest list.', ['satin gloves']],
  ],
  1,
  ['case-lock', { game: 'tumbler' }, 'knew the combination', 'Zero scratches — the thief knew the dial!'],
  [{ kind: 'collect', gem: 'seal', count: 12 }, 18, 'satin gloves', 'White satin threads under the seal!'],
  [
    'dance-card',
    { game: 'shred', note: 'Meet by vault · midnight waltz' },
    'swan-feather mask',
    'Swan feather in the card!',
  ],
  'BUSTED! Lady Seraphine Ashdown — The Swan — hid the Heart of Saffron inside her feathered mask lining!',
]);
const LIGHTHOUSE = mkCase([
  'lighthouse',
  'Lights Out at Gullrock',
  'Gullrock Pastel Light · 1:40 AM',
  120,
  [
    ['Gullrock Light, 1:40 AM. The disco beacon clicked off — Keeper Amos vanished!', 0.5, 0.48],
    ['Four island VIPs. One sneaky light-switch culprit.', 0.5, 0.5],
    ['Even a seaside storm leaves a sparkly clue trail!', 0.52, 0.5],
  ],
  [
    ['Tobias', 'Apprentice', 'Sorted seashells in the cellar.', ['oil-store key']],
    ['Capt. Red Marlowe', 'Yacht Skipper', 'Parked his boat in the cove.', ['signs "C."', 'paid by smugglers']],
    [
      'Inspector Cole',
      'Harbor Inspector',
      'Audited the beacon guestbook.',
      ['signs "C."', 'paid by smugglers', 'oil-store key'],
    ],
    ['Maud Wren', 'Keeper Sister', 'Baked scones in the galley.', ['signs "C."', 'oil-store key']],
  ],
  2,
  ['log-page', { game: 'shred', note: 'Douse beacon 1:40 · bay clear · C.' }, 'signs "C."', 'Forged memo signed "C."!'],
  [
    { kind: 'unlock', locks: [8, 10, 12, 22, 26, 36, 38, 40] },
    22,
    'paid by smugglers',
    'Smuggler receipts in the box!',
  ],
  ['rope-fibres', { game: 'tumbler' }, 'oil-store key', 'Fresh brass filings from the oil-store key!'],
  'BUSTED! Inspector Harriet Cole flipped the breaker for smugglers — Keeper Amos was napping safely in the pantry!',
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
