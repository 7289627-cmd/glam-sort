import type { ClipId } from './clips';

/**
 * The lady of the boutique. She only says what is on the screen in big letters at that moment, so the game is the
 * same with the sound off. She speaks at the good moments only, never at a mistake or a loss.
 */
export type Line = 'fabulous' | 'oohlala' | 'magnifique' | 'glamorous' | 'chic';
export const TAKES: Readonly<Record<Line, readonly ClipId[]>> = {
  fabulous: ['vo-fabulous-1', 'vo-fabulous-2', 'vo-fabulous-3'],
  oohlala: ['vo-oohlala-1', 'vo-oohlala-2'],
  magnifique: ['vo-magnifique-1', 'vo-magnifique-2'],
  glamorous: ['vo-glamorous-1', 'vo-glamorous-2'],
  chic: ['vo-chic-1', 'vo-chic-2'],
};
/** Matches in a row: the first two have no voice, so the third is a surprise. */
export const COMBO_LINE: Readonly<Partial<Record<number, Line>>> = { 3: 'fabulous', 5: 'oohlala', 7: 'magnifique' };
/** Seconds between two calls in a row of matches: about two a stage. The rare moments never have to wait. */
const REST = 12;
const RARE: readonly Line[] = ['magnifique', 'glamorous', 'chic'];
const turn = new Map<Line, number>();
let lastAt = -99;
let threes = 0;

/** The next way to say it, never the same one twice running, or nothing if she has only just spoken. */
export function nextTake(line: Line, now: number): ClipId | null {
  // Every second time she waits for five in a row, or that word would never be heard.
  if (line === 'fabulous' && ++threes % 2 === 0) return null;
  if (!RARE.includes(line) && now - lastAt < REST) return null;
  lastAt = now;
  const n = turn.get(line) ?? 0;
  turn.set(line, n + 1);
  return TAKES[line][n % TAKES[line].length] ?? null;
}
