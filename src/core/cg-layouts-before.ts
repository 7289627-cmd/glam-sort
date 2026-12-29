import { cgGrid, cgPts } from './cg-picture';
import type { LayoutDef } from './layouts';

/** The boards of five stages until December 25, 2026. A phone turned them on their side. Kept for half-played games. */
export const CG_LAYOUTS_BEFORE: Readonly<Partial<Record<number, LayoutDef>>> = {
  3: {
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
  5: {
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
  10: {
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
  14: {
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
  16: {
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
};
