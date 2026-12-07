import { rand, shuffle } from './daily';
import type { Examine, MiniAction, MiniGameState } from './types';

export const DUST_COLS = 16;
export const DUST_ROWS = 10;
const SPEEDS: readonly [number, number, number] = [90, -130, 170];
export const dustTargetCells = (): readonly number[] =>
  Array.from({ length: DUST_COLS * DUST_ROWS }, (_, i) => i).filter(
    (i) => Math.hypot((i % DUST_COLS) - 7.5, Math.floor(i / DUST_COLS) - 4.5) <= 3.8,
  );
const PRINT_CELLS = dustTargetCells();
export const dustRatio = (brushed: readonly number[]): number =>
  PRINT_CELLS.filter((c) => brushed.includes(c)).length / PRINT_CELLS.length;
const isOrdered = (order: readonly number[]): boolean => order.every((v, i) => v === i);
export function startMini(test: Examine, seed: number): readonly [MiniGameState, number] {
  if (test.game === 'dust') return [{ game: 'dust', left: 15, brushed: [] }, seed];
  if (test.game === 'shred') {
    const [mixed, s1] = shuffle([0, 1, 2, 3, 4, 5], seed);
    return [{ game: 'shred', left: 15, order: isOrdered(mixed) ? [1, 0, 2, 3, 4, 5] : mixed, held: null }, s1];
  }
  const [r1, s1] = rand(seed);
  const [r2, s2] = rand(s1);
  const [r3, s3] = rand(s2);
  return [
    {
      game: 'tumbler',
      left: 15,
      ring: 0,
      deg: [Math.round(60 + r1 * 240), Math.round(60 + r2 * 240), Math.round(60 + r3 * 240)],
    },
    s3,
  ];
}
function stepTumbler(m: Extract<MiniGameState, { game: 'tumbler' }>): MiniGameState | 'cracked' {
  const norm = ((m.deg[m.ring] % 360) + 360) % 360;
  if (Math.min(norm, 360 - norm) > 12) return { ...m, left: Math.max(0.1, m.left - 1.5) };
  return m.ring === 2 ? 'cracked' : { ...m, ring: m.ring === 0 ? 1 : 2 };
}
function stepShred(m: Extract<MiniGameState, { game: 'shred' }>, strip: number): MiniGameState | 'cracked' {
  if (strip < 0 || strip >= m.order.length) return m;
  if (m.held === null) return { ...m, held: strip };
  if (m.held === strip) return { ...m, held: null };
  const next = [...m.order];
  const [a, b] = [next[m.held], next[strip]];
  if (a !== undefined && b !== undefined) [next[m.held], next[strip]] = [b, a];
  return isOrdered(next) ? 'cracked' : { ...m, order: next, held: null };
}
export function miniStep(m: MiniGameState, a: MiniAction): MiniGameState | 'cracked' {
  if (a.kind === 'stop') return m.game === 'tumbler' ? stepTumbler(m) : m;
  if (a.kind === 'pick') return m.game === 'shred' ? stepShred(m, a.strip) : m;
  if (m.game !== 'dust') return m;
  const merged = [...new Set([...m.brushed, ...a.cells.filter((c) => c >= 0 && c < DUST_COLS * DUST_ROWS)])];
  return dustRatio(merged) >= 0.85 ? 'cracked' : { ...m, brushed: merged };
}
export function tickMini(m: MiniGameState, dt: number): MiniGameState | 'timeout' {
  const left = m.left - dt;
  if (left <= 0) return 'timeout';
  if (m.game !== 'tumbler') return { ...m, left };
  const spin = (i: 0 | 1 | 2): number => (m.ring === i ? (m.deg[i] + SPEEDS[i] * dt + 360) % 360 : m.deg[i]);
  return { ...m, left, deg: [spin(0), spin(1), spin(2)] };
}
