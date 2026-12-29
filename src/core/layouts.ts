import type { Tile } from './types';

export type SlotPos = {
  readonly x: number;
  readonly y: number;
  readonly z: number;
};

export type LayoutDef = {
  readonly id: string;
  readonly name: string;
  readonly cols: number;
  readonly rows: number;
  readonly slots: readonly SlotPos[];
  /** A picture with a top and a bottom. A phone held upright does not turn it on its side. */
  readonly upright?: boolean;
  /** How many kinds of item, "?" tiles and frozen tiles it has. Without this the stage number decides. */
  readonly mix?: readonly [number, number, number];
};

const grid = (xs: readonly number[], ys: readonly number[], z: number): readonly SlotPos[] =>
  ys.flatMap((y) => xs.map((x) => ({ x, y, z })));

const pts = (coords: readonly (readonly [number, number])[], z: number): readonly SlotPos[] =>
  coords.map(([x, y]) => ({ x, y, z }));

// 6 handcrafted 3D architectural tile formations (every layout has tile count divisible by 3)
export const LAYOUTS: readonly LayoutDef[] = [
  {
    id: 'pyramid',
    name: 'BOUTIQUE PYRAMID',
    cols: 4,
    rows: 3,
    // 12 + 6 + 3 = 21 tiles (7 triples), zero wasted outer margin
    slots: [...grid([0, 2, 4, 6], [0, 2, 4], 0), ...grid([1, 3, 5], [1, 3], 1), ...grid([1, 3, 5], [2], 2)],
  },
  {
    id: 'diamond',
    name: 'RUNWAY DIAMOND',
    cols: 6,
    rows: 5,
    // 18 + 9 + 3 = 30 tiles (10 triples)
    slots: [
      ...grid([4, 6], [0, 8], 0),
      ...grid([2, 4, 6, 8], [2, 6], 0),
      ...grid([0, 2, 4, 6, 8, 10], [4], 0),
      ...grid([3, 5, 7], [2, 4, 6], 1),
      ...grid([3, 5, 7], [4], 2),
    ],
  },
  {
    id: 'mirrors',
    name: 'TWIN MIRRORS',
    cols: 6,
    rows: 5,
    // 20 + 12 + 4 = 36 tiles (12 triples)
    slots: [
      ...grid([0, 2, 8, 10], [0, 2, 4, 6], 0),
      ...grid([4, 6], [2, 4], 0),
      ...grid([0, 2, 8, 10], [1, 3, 5], 1),
      ...grid([1, 9], [2, 4], 2),
    ],
  },
  {
    id: 'crown',
    name: 'GRAND CROWN',
    cols: 6,
    rows: 5,
    // 22 + 13 + 6 + 1 = 42 tiles (14 triples)
    slots: [
      ...grid([0, 2, 4, 6, 8, 10], [4, 6, 8], 0),
      ...pts(
        [
          [0, 2],
          [4, 2],
          [6, 2],
          [10, 2],
        ],
        0,
      ),
      ...grid([1, 3, 5, 7, 9], [5, 7], 1),
      ...pts(
        [
          [1, 3],
          [5, 3],
          [9, 3],
        ],
        1,
      ),
      ...grid([3, 5, 7], [4, 6], 2),
      { x: 5, y: 5, z: 3 },
    ],
  },
  {
    id: 'heart',
    name: 'VELVET HEART',
    cols: 6,
    rows: 5,
    // 20 + 14 + 8 + 3 = 45 tiles (15 triples)
    slots: [
      ...pts(
        [
          [2, 0],
          [8, 0],
        ],
        0,
      ),
      ...grid([0, 2, 4, 6, 8, 10], [2, 4], 0),
      ...grid([2, 4, 6, 8], [6], 0),
      ...grid([4, 6], [8], 0),
      ...pts(
        [
          [1, 1],
          [3, 1],
          [7, 1],
          [9, 1],
        ],
        1,
      ),
      ...grid([1, 3, 5, 7, 9], [3], 1),
      ...grid([3, 5, 7], [5], 1),
      ...grid([4, 6], [7], 1),
      ...grid([2, 4, 6, 8], [2], 2),
      ...grid([3, 5, 7], [4], 2),
      { x: 5, y: 6, z: 2 },
      ...grid([3, 5, 7], [3], 3),
    ],
  },
  {
    id: 'vip',
    name: 'VIP SHOWCASE',
    cols: 6,
    rows: 5,
    // 24 + 12 + 8 + 4 = 48 tiles (16 triples)
    slots: [
      ...grid([0, 2, 4, 6, 8, 10], [0, 2, 4, 6], 0),
      ...grid([2, 4, 6, 8], [1, 3, 5], 1),
      ...grid([2, 4, 6, 8], [2, 4], 2),
      ...grid([4, 6], [2, 4], 3),
    ],
  },
];

export function layoutForWave(wave: number): LayoutDef {
  const idx = Math.max(0, Math.floor(wave) - 1) % LAYOUTS.length;
  return LAYOUTS[idx] ?? LAYOUTS[0] ?? { id: 'pyramid', name: 'BOUTIQUE PYRAMID', cols: 5, rows: 4, slots: [] };
}

export function isPosBlocked(pos: SlotPos, all: readonly SlotPos[]): boolean {
  for (const other of all) {
    if (other.z > pos.z && Math.abs(other.x - pos.x) < 2 && Math.abs(other.y - pos.y) < 2) {
      return true;
    }
  }
  return false;
}

export const isTileBlocked = (tile: Tile, tiles: readonly Tile[]): boolean => isPosBlocked(tile, tiles);

export const isTilePlayable = (tile: Tile, tiles: readonly Tile[]): boolean => !tile.ice && !isTileBlocked(tile, tiles);

export const blockedUidSet = (tiles: readonly Tile[]): ReadonlySet<number> => {
  const out = new Set<number>();
  for (const t of tiles) {
    if (isTileBlocked(t, tiles)) out.add(t.uid);
  }
  return out;
};
