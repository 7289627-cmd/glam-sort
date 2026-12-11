import type { LayoutDef, SlotPos } from './layouts';

export const cgGrid = (xs: readonly number[], ys: readonly number[], z: number): readonly SlotPos[] =>
  ys.flatMap((y) => xs.map((x) => ({ x, y, z })));

export const cgPts = (coords: readonly (readonly [number, number])[], z: number): readonly SlotPos[] =>
  coords.map(([x, y]) => ({ x, y, z }));

// Stages 1–9: handcrafted widescreen 16:9 3D architectural Mahjong formations (every count divisible by 3)
export const CG_LAYOUTS_PART_A: readonly LayoutDef[] = [
  {
    id: 'pavilion',
    name: 'PARISIAN PAVILION',
    cols: 6,
    rows: 3,
    // 18 + 6 + 3 = 27 tiles (9 triples)
    slots: [
      ...cgGrid([0, 2, 4, 6, 8, 10], [0, 2, 4], 0),
      ...cgGrid([2, 5, 8], [1, 3], 1),
      ...cgGrid([3, 5, 7], [2], 2),
    ],
  },
  {
    id: 'butterfly',
    name: 'BUTTERFLY WINGS',
    cols: 8,
    rows: 4,
    // 22 + 11 + 3 = 36 tiles (12 triples)
    slots: [
      ...cgGrid([0, 2, 12, 14], [0, 2, 4, 6], 0),
      ...cgGrid([4, 10], [2, 4], 0),
      ...cgGrid([6, 8], [2], 0),
      ...cgGrid([1, 13], [1, 3, 5], 1),
      ...cgGrid([3, 11], [2, 4], 1),
      { x: 7, y: 2, z: 1 },
      ...cgPts(
        [
          [2, 3],
          [7, 2],
          [12, 3],
        ],
        2,
      ),
    ],
  },
  {
    id: 'arch',
    name: 'CHAMPS-ÉLYSÉES ARCH',
    cols: 8,
    rows: 4,
    // 24 + 14 + 4 = 42 tiles (14 triples)
    slots: [
      ...cgGrid([0, 2, 4, 6, 8, 10, 12, 14], [0, 2], 0),
      ...cgGrid([0, 2, 12, 14], [4, 6], 0),
      ...cgGrid([1, 3, 5, 7, 9, 11, 13], [1], 1),
      ...cgGrid([1, 13], [3, 5], 1),
      ...cgPts(
        [
          [3, 3],
          [7, 3],
          [11, 3],
        ],
        1,
      ),
      ...cgPts(
        [
          [2, 1],
          [6, 1],
          [8, 1],
          [12, 1],
        ],
        2,
      ),
    ],
  },
  {
    id: 'runways',
    name: 'TWIN RUNWAYS',
    cols: 8,
    rows: 4,
    // 26 + 13 + 6 = 45 tiles (15 triples)
    slots: [
      ...cgGrid([0, 2, 4, 6, 8, 10, 12, 14], [0, 6], 0),
      ...cgGrid([0, 4, 6, 8, 10, 14], [2], 0),
      ...cgGrid([2, 6, 8, 12], [4], 0),
      ...cgGrid([1, 5, 9, 13], [1, 5], 1),
      ...cgGrid([3, 5, 7, 9, 11], [3], 1),
      ...cgGrid([3, 7, 11], [1, 5], 2),
    ],
  },
  {
    id: 'tiara',
    name: 'ROYAL TIARA',
    cols: 8,
    rows: 4,
    // 26 + 14 + 6 + 2 = 48 tiles (16 triples)
    slots: [
      ...cgGrid([0, 2, 4, 6, 8, 10, 12, 14], [4, 6], 0),
      ...cgGrid([2, 4, 6, 8, 10, 12], [2], 0),
      ...cgGrid([0, 6, 8, 14], [0], 0),
      ...cgGrid([1, 3, 5, 7, 9, 11, 13], [5], 1),
      ...cgGrid([3, 5, 7, 9, 11], [3], 1),
      ...cgGrid([6, 8], [1], 1),
      ...cgGrid([3, 7, 11], [4], 2),
      ...cgGrid([5, 7, 9], [2], 2),
      ...cgGrid([6, 8], [3], 3),
    ],
  },
  {
    id: 'bow',
    name: 'VELVET BOW',
    cols: 8,
    rows: 4,
    // 28 + 14 + 6 = 48 tiles (16 triples)
    slots: [
      ...cgGrid([0, 2, 4, 10, 12, 14], [0, 2, 4, 6], 0),
      ...cgGrid([6, 8], [2, 4], 0),
      ...cgGrid([1, 3, 11, 13], [1, 3, 5], 1),
      ...cgGrid([7], [2, 4], 1),
      ...cgGrid([2, 7, 12], [2, 4], 2),
    ],
  },
  {
    id: 'chandelier',
    name: 'DIAMOND CHANDELIER',
    cols: 8,
    rows: 4,
    // 24 + 15 + 9 + 3 = 51 tiles (17 triples)
    slots: [
      ...cgGrid([0, 2, 4, 6, 8, 10, 12, 14], [2], 0),
      ...cgGrid([2, 4, 6, 8, 10, 12], [0, 4], 0),
      ...cgGrid([4, 6, 8, 10], [6], 0),
      ...cgGrid([1, 3, 5, 7, 9, 11, 13], [2], 1),
      ...cgGrid([3, 5, 7, 9, 11], [4], 1),
      ...cgGrid([5, 7, 9], [0], 1),
      ...cgGrid([3, 5, 7, 9, 11], [2], 2),
      ...cgGrid([5, 7, 9], [4], 2),
      { x: 7, y: 0, z: 2 },
      ...cgGrid([5, 7, 9], [2], 3),
    ],
  },
  {
    id: 'palais',
    name: 'GRAND PALAIS',
    cols: 8,
    rows: 4,
    // 32 + 15 + 6 + 1 = 54 tiles (18 triples)
    slots: [
      ...cgGrid([0, 2, 4, 6, 8, 10, 12, 14], [0, 2, 4, 6], 0),
      ...cgGrid([1, 4, 7, 10, 13], [1, 3, 5], 1),
      ...cgGrid([4, 7, 10], [2, 4], 2),
      { x: 7, y: 3, z: 3 },
    ],
  },
  {
    id: 'starlight',
    name: 'STARLIGHT GALA',
    cols: 8,
    rows: 4,
    // 26 + 16 + 9 + 3 = 54 tiles (18 triples)
    slots: [
      ...cgGrid([0, 2, 4, 6, 8, 10, 12, 14], [2, 4], 0),
      ...cgGrid([2, 6, 8, 12], [0, 6], 0),
      ...cgPts(
        [
          [4, 0],
          [10, 6],
        ],
        0,
      ),
      ...cgGrid([1, 3, 5, 7, 9, 11, 13], [3], 1),
      ...cgGrid([3, 5, 7, 9, 11], [1], 1),
      ...cgGrid([3, 7, 9, 11], [5], 1),
      ...cgGrid([3, 5, 7, 9, 11], [3], 2),
      ...cgGrid([5, 7, 9], [1], 2),
      { x: 7, y: 5, z: 2 },
      ...cgGrid([5, 7, 9], [3], 3),
    ],
  },
];
