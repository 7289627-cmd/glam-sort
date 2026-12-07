import { rand, shuffle } from './daily';
import type { Examine, MiniAction, MiniGameState } from './types';

export const MINI_DURATION = 15;
export const DUST_COLS = 16;
export const DUST_ROWS = 10;
const TUMBLER_SPEEDS: readonly [number, number, number] = [90, -130, 170];
const TUMBLER_TOL = 12;

export function dustTargetCells(): readonly number[] {
  const out: number[] = [];
  for (let r = 1; r <= 8; r += 1) {
    for (let c = 4; c <= 11; c += 1) {
      const dx = (c - 7.5) / 3.8;
      const dy = (r - 4.5) / 3.8;
      if (dx * dx + dy * dy <= 1) out.push(r * DUST_COLS + c);
    }
  }
  return out;
}

const PRINT_CELLS = dustTargetCells();

export function dustRatio(brushed: readonly number[]): number {
  let hit = 0;
  for (const c of PRINT_CELLS) if (brushed.includes(c)) hit += 1;
  return hit / PRINT_CELLS.length;
}

function isOrdered(order: readonly number[]): boolean {
  return order.every((v, i) => v === i);
}

export function startMini(test: Examine, seed: number): readonly [mini: MiniGameState, seed: number] {
  switch (test.game) {
    case 'dust':
      return [{ game: 'dust', left: MINI_DURATION, brushed: [] }, seed];
    case 'tumbler': {
      const [r1, s1] = rand(seed);
      const [r2, s2] = rand(s1);
      const [r3, s3] = rand(s2);
      const deg: readonly [number, number, number] = [
        Math.round(60 + r1 * 240),
        Math.round(60 + r2 * 240),
        Math.round(60 + r3 * 240),
      ];
      return [{ game: 'tumbler', left: MINI_DURATION, ring: 0, deg }, s3];
    }
    case 'shred': {
      const [mixed, s1] = shuffle([0, 1, 2, 3, 4, 5], seed);
      const order = isOrdered(mixed) ? [1, 0, 2, 3, 4, 5] : mixed;
      return [{ game: 'shred', left: MINI_DURATION, order, held: null }, s1];
    }
  }
}

function angleDist(deg: number): number {
  const norm = ((deg % 360) + 360) % 360;
  return Math.min(norm, 360 - norm);
}

function stepTumbler(m: Extract<MiniGameState, { game: 'tumbler' }>): MiniGameState | 'cracked' {
  const current = m.deg[m.ring];
  if (angleDist(current) > TUMBLER_TOL) return { ...m, left: Math.max(0.1, m.left - 1.5) };
  if (m.ring === 2) return 'cracked';
  const nextRing: 0 | 1 | 2 = m.ring === 0 ? 1 : 2;
  return { ...m, ring: nextRing };
}

function stepShred(m: Extract<MiniGameState, { game: 'shred' }>, strip: number): MiniGameState | 'cracked' {
  if (strip < 0 || strip >= m.order.length) return m;
  if (m.held === null) return { ...m, held: strip };
  if (m.held === strip) return { ...m, held: null };
  const next = [...m.order];
  const a = next[m.held];
  const b = next[strip];
  if (a !== undefined && b !== undefined) {
    next[m.held] = b;
    next[strip] = a;
  }
  return isOrdered(next) ? 'cracked' : { ...m, order: next, held: null };
}

export function miniStep(m: MiniGameState, a: MiniAction): MiniGameState | 'cracked' {
  switch (a.kind) {
    case 'brush': {
      if (m.game !== 'dust') return m;
      const merged = [...new Set([...m.brushed, ...a.cells.filter((c) => c >= 0 && c < DUST_COLS * DUST_ROWS)])];
      return dustRatio(merged) >= 0.85 ? 'cracked' : { ...m, brushed: merged };
    }
    case 'stop':
      return m.game === 'tumbler' ? stepTumbler(m) : m;
    case 'pick':
      return m.game === 'shred' ? stepShred(m, a.strip) : m;
  }
}

export function tickMini(m: MiniGameState, dt: number): MiniGameState | 'timeout' {
  const left = m.left - dt;
  if (left <= 0) return 'timeout';
  if (m.game !== 'tumbler') return { ...m, left };
  const deg: readonly [number, number, number] = [
    m.ring === 0 ? (m.deg[0] + TUMBLER_SPEEDS[0] * dt + 360) % 360 : m.deg[0],
    m.ring === 1 ? (m.deg[1] + TUMBLER_SPEEDS[1] * dt + 360) % 360 : m.deg[1],
    m.ring === 2 ? (m.deg[2] + TUMBLER_SPEEDS[2] * dt + 360) % 360 : m.deg[2],
  ];
  return { ...m, left, deg };
}
