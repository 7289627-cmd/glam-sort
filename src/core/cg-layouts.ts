import { CG_LAYOUTS_PART_A, cgGrid, cgPts } from './cg-layouts-a';
import type { LayoutDef } from './layouts';

// Stages 10–18: larger panoramic 8×5 & 10×5 4-layer formations
const CG_LAYOUTS_PART_B: readonly LayoutDef[] = [
  {
    id: 'terrace',
    name: 'EIFFEL TERRACE',
    cols: 8,
    rows: 5,
    // 32 + 16 + 7 + 2 = 57 tiles (19 triples)
    slots: [
      ...cgGrid([0, 2, 4, 6, 8, 10, 12, 14], [6, 8], 0),
      ...cgGrid([2, 4, 6, 8, 10, 12], [2, 4], 0),
      ...cgGrid([4, 6, 8, 10], [0], 0),
      ...cgGrid([1, 3, 5, 7, 9, 11, 13], [7], 1),
      ...cgGrid([3, 5, 7, 9, 11], [5], 1),
      ...cgGrid([4, 6, 8, 10], [2], 1),
      ...cgGrid([3, 5, 7, 9, 11], [6], 2),
      ...cgGrid([6, 8], [3], 2),
      ...cgGrid([6, 8], [5], 3),
    ],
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
  {
    id: 'fountain',
    name: 'GOLDEN FOUNTAIN',
    cols: 10,
    rows: 5,
    // 36 + 18 + 9 + 3 = 66 tiles (22 triples)
    slots: [
      ...cgGrid([0, 2, 4, 6, 8, 10, 12, 14, 16, 18], [6, 8], 0),
      ...cgGrid([2, 4, 6, 8, 10, 12, 14, 16], [4], 0),
      ...cgGrid([4, 6, 8, 10, 12, 14], [2], 0),
      ...cgGrid([8, 10], [0], 0),
      ...cgGrid([1, 3, 5, 7, 9, 11, 13, 15, 17], [7], 1),
      ...cgGrid([3, 5, 7, 9, 11, 13, 15], [5], 1),
      ...cgGrid([8, 10], [2], 1),
      ...cgGrid([5, 7, 9, 11, 13], [6], 2),
      ...cgGrid([6, 8, 10, 12], [4], 2),
      ...cgGrid([7, 9, 11], [5], 3),
    ],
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
  {
    id: 'cathedral',
    name: 'VELVET CATHEDRAL',
    cols: 10,
    rows: 5,
    // 38 + 20 + 8 + 3 = 69 tiles (23 triples)
    slots: [
      ...cgGrid([0, 2, 4, 6, 8, 10, 12, 14, 16, 18], [4, 6, 8], 0),
      ...cgGrid([2, 6, 8, 10, 12, 16], [2], 0),
      ...cgGrid([8, 10], [0], 0),
      ...cgGrid([1, 3, 5, 7, 9, 11, 13, 15, 17], [5, 7], 1),
      ...cgGrid([8, 10], [2], 1),
      ...cgGrid([3, 7, 11, 15], [5, 7], 2),
      ...cgGrid([7, 9, 11], [6], 3),
    ],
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

export const CG_LAYOUTS: readonly LayoutDef[] = [...CG_LAYOUTS_PART_A, ...CG_LAYOUTS_PART_B];

export const DAILY_LAYOUT: LayoutDef = {
  id: 'daily-prism',
  name: 'DAILY ROYAL PRISM',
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

export function dailySeedFromKey(dayKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dayKey.length; i += 1) {
    h ^= dayKey.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h > 0 ? h : 1337;
}
