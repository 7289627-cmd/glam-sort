import { CG_LAYOUTS_PART_A } from './cg-layouts-a';
import { CG_LAYOUTS_PART_C } from './cg-layouts-c';
import { CG_LAYOUTS_BEFORE } from './cg-layouts-before';
import { cgGrid, cgPts, picture } from './cg-picture';
import type { LayoutDef } from './layouts';

// Stages 10–18: larger panoramic 8×5 & 10×5 4-layer formations
const CG_LAYOUTS_PART_B: readonly LayoutDef[] = [
  // 24 + 22 + 7 + 2 + 2 = 57 tiles (19 triples)
  {
    ...picture(
      'terrace',
      'EIFFEL TERRACE',
      [17, 13, 10],
      '0:7 2:7 4:6-8 6:5-9 8:3-11 10:1-5,9-13 12:0-4,10-14',
      '0:7 2:7 4:6-8 6:5-9 8:3-11 10:3-5,9-11 12:0-4,10-14',
      '1:7 3:7 6:7 8:6-8 11:3,11',
      '11:3,11',
      '11:3,11',
    ),
    rows: 7,
  },
  {
    id: 'couture',
    name: 'COUTURE CROWN',
    cols: 8,
    rows: 5,
    // 32 + 18 + 8 + 2 = 60 tiles (20 triples)
    slots: [
      ...cgGrid([0, 2, 4, 6, 8, 10, 12, 14], [2, 4, 6, 8], 0),
      ...cgGrid([1, 3, 5, 7, 9, 11, 13], [3, 7], 1),
      ...cgGrid([2, 6, 8, 12], [5], 1),
      ...cgGrid([3, 5, 9, 11], [4, 6], 2),
      ...cgGrid([6, 8], [5], 3),
    ],
  },
  {
    id: 'sunburst',
    name: 'RIVIERA SUNBURST',
    cols: 10,
    rows: 5,
    // 34 + 18 + 8 + 3 = 63 tiles (21 triples)
    slots: [
      ...cgGrid([0, 2, 4, 6, 8, 10, 12, 14, 16, 18], [4], 0),
      ...cgGrid([2, 4, 6, 8, 10, 12, 14, 16], [2, 6], 0),
      ...cgGrid([6, 8, 10, 12], [0, 8], 0),
      ...cgGrid([3, 5, 7, 9, 11, 13, 15], [3, 5], 1),
      ...cgGrid([7, 11], [1, 7], 1),
      ...cgGrid([5, 7, 11, 13], [3, 5], 2),
      ...cgGrid([7, 9, 11], [4], 3),
    ],
  },
  {
    id: 'bridge',
    name: 'EMERALD BRIDGE',
    cols: 10,
    rows: 5,
    // 36 + 18 + 9 = 63 tiles (21 triples)
    slots: [
      ...cgGrid([0, 2, 16, 18], [0, 2, 4, 6, 8], 0),
      ...cgGrid([4, 6, 8, 10, 12, 14], [2, 4], 0),
      ...cgGrid([4, 14], [0, 6], 0),
      ...cgGrid([1, 17], [1, 3, 5, 7], 1),
      ...cgGrid([5, 7, 9, 11, 13], [2, 4], 1),
      ...cgGrid([1, 5, 7, 9, 11, 13, 17], [3], 2),
      ...cgPts(
        [
          [1, 5],
          [17, 5],
        ],
        2,
      ),
    ],
  },
  // 30 + 20 + 11 + 5 = 66 tiles (22 triples)
  {
    ...picture(
      'fountain',
      'GOLDEN FOUNTAIN',
      [18, 14, 10],
      '0:2-4,10-12 2:1,5-9,13 4:0,7,14 6:0-14 8:3-11 10:7 12:4-10',
      '0:3,11 2:6-8 4:7 6:1-13 8:4-10 10:7 12:5-9',
      '2:7 6:2-12 8:5-9 12:7',
      '6:3-11',
    ),
    rows: 7,
  },
  {
    id: 'atelier',
    name: 'PERFUMERY VAULT',
    cols: 10,
    rows: 5,
    // 40 + 18 + 6 + 2 = 66 tiles (22 triples)
    slots: [
      ...cgGrid([0, 2, 4, 6, 8, 10, 12, 14, 16, 18], [0, 2, 6, 8], 0),
      ...cgGrid([1, 4, 7, 10, 13, 16], [1, 4, 7], 1),
      ...cgGrid([4, 9, 14], [2, 6], 2),
      ...cgGrid([8, 10], [4], 3),
    ],
  },
  // 36 + 25 + 7 + 1 = 69 tiles (23 triples)
  {
    ...picture(
      'cathedral',
      'VELVET CATHEDRAL',
      [18, 14, 10],
      '0:7 2:6-8 4:1,5-9,13 6:0-14 8:0-14 10:0-4,10-14 12:0-4,10-14',
      '1:7 3:1,6-8,13 5:5-9 7:1-13 9:1-5,9-13 11:1-3,11-13',
      '2:7 4:7 6:7 9:5,9 11:2,12',
      '5:7',
    ),
    rows: 7,
  },
  {
    id: 'gallery',
    name: 'CRYSTAL GALLERY',
    cols: 10,
    rows: 5,
    // 40 + 21 + 9 + 2 = 72 tiles (24 triples)
    slots: [
      ...cgGrid([0, 2, 4, 6, 8, 10, 12, 14, 16, 18], [0, 2, 6, 8], 0),
      ...cgGrid([1, 4, 7, 10, 13, 16, 18], [1, 4, 7], 1),
      ...cgGrid([4, 9, 14], [1, 4, 7], 2),
      ...cgGrid([8, 10], [4], 3),
    ],
  },
  {
    id: 'imperial',
    name: 'IMPERIAL FINALE',
    cols: 10,
    rows: 5,
    // 40 + 20 + 9 + 3 = 72 tiles (24 triples)
    slots: [
      ...cgGrid([0, 2, 4, 6, 8, 10, 12, 14, 16, 18], [0, 2, 6, 8], 0),
      ...cgGrid([1, 3, 5, 7, 9, 11, 13, 15, 17], [1, 7], 1),
      ...cgGrid([8, 10], [4], 1),
      ...cgGrid([3, 6, 9, 12, 15], [2], 2),
      ...cgGrid([4, 9, 14], [6], 2),
      { x: 9, y: 4, z: 2 },
      ...cgGrid([7, 9, 11], [4], 3),
    ],
  },
];

export const CG_LAYOUTS: readonly LayoutDef[] = [...CG_LAYOUTS_PART_A, ...CG_LAYOUTS_PART_B, ...CG_LAYOUTS_PART_C];

export const DAILY_LAYOUT: LayoutDef = {
  id: 'daily-prism',
  name: 'ROYAL PRISM',
  cols: 8,
  rows: 4,
  // 28 + 14 + 6 = 48 tiles (16 triples)
  slots: [
    ...cgGrid([0, 2, 4, 6, 8, 10, 12, 14], [2, 4], 0),
    ...cgGrid([2, 4, 6, 8, 10, 12], [0, 6], 0),
    ...cgGrid([1, 3, 5, 7, 9, 11, 13], [1, 5], 1),
    ...cgGrid([3, 7, 11], [2, 4], 2),
  ],
};

export function cgLayoutForStage(stage: number): LayoutDef {
  const idx = Math.max(0, Math.floor(stage) - 1) % CG_LAYOUTS.length;
  return CG_LAYOUTS[idx] ?? DAILY_LAYOUT;
}

/** The board a stage had before. Until there were 36, the first 18 came round again from stage 19 on. */
export const cgEarlierLayout = (stage: number): LayoutDef => {
  const first = ((stage - 1) % 18) + 1;
  return CG_LAYOUTS_BEFORE[first] ?? cgLayoutForStage(first);
};

const DAILY_PICTURES: readonly LayoutDef[] = [
  DAILY_LAYOUT,
  ...['heart', 'terrace', 'ring', 'gift', 'moon', 'tiara', 'handbag', 'flake', 'mask', 'parfum', 'cocoa'].flatMap(
    (id) => CG_LAYOUTS.filter((l) => l.id === id),
  ),
];
/** Days since a fixed day long ago. March comes first, so that a leap day is the last day of its year. */
function dayNumber(dayKey: string): number {
  const month = (Number(dayKey.slice(5, 7)) + 9) % 12;
  const year = Number(dayKey.slice(0, 4)) - Number(month >= 10);
  const leapDays = Math.floor(year / 4) - Math.floor(year / 100) + Math.floor(year / 400);
  return 365 * year + leapDays + Math.floor((153 * month + 2) / 5) + Number(dayKey.slice(8));
}
/** Another picture every day, twelve in turn. Until December 2026 it was always the first. */
export const dailyLayout = (dayKey: string): LayoutDef =>
  DAILY_PICTURES[dayNumber(dayKey) % DAILY_PICTURES.length] ?? DAILY_LAYOUT;

export function dailySeedFromKey(dayKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dayKey.length; i += 1) {
    h ^= dayKey.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h > 0 ? h : 1337;
}
