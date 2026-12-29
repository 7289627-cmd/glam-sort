/*
 * A nervous double tap counts once. The memory is small on purpose: fast taps in other places, and a booster
 * pressed again after a tile was taken, are what good players do.
 */
const TILE_MS = 250;
const BOOSTER_MS = 500;
const NEW_BOARD_MS = 300;
export type Tap = Readonly<{ at: number; x: number; y: number }>;
let last: { tap: Tap; covered: ReadonlySet<number> } = { tap: { at: -Infinity, x: 0, y: 0 }, covered: new Set() };
let booster = { at: -Infinity, id: '' };

/** The same spot again, a moment later, on a tile that was still covered then? The finger did not aim for that one. */
export const landedBelow = (uid: number, tap: Tap, reach: number): boolean =>
  tap.at - last.tap.at < TILE_MS && last.covered.has(uid) && Math.hypot(tap.x - last.tap.x, tap.y - last.tap.y) < reach;

let boardAt = -Infinity;
/** A card closed at a tap and left a board there. */
export function boardCameUp(at: number): void {
  boardAt = at;
}
/** The second half of a double tap on that card must not play on the board. */
export const tooFresh = (at: number): boolean => at - boardAt < NEW_BOARD_MS;

export function tookTile(tap: Tap, coveredBefore: ReadonlySet<number>): void {
  last = { tap, covered: coveredBefore };
  booster = { at: -Infinity, id: '' };
}

export function pressedTwice(id: string, at: number): boolean {
  const twice = booster.id === id && at - booster.at < BOOSTER_MS;
  if (!twice) booster = { at, id };
  return twice;
}
