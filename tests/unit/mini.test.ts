import { expect, test } from 'vitest';
import { dustTargetCells, miniStep, startMini, tickMini } from '../../src/core/mini';

test('dust micro-game cracks when >= 85% of print cells are brushed', () => {
  const [m0] = startMini({ game: 'dust' }, 1);
  const cells = dustTargetCells();
  const half = miniStep(m0, { kind: 'brush', cells: cells.slice(0, 10) });
  expect(half).not.toBe('cracked');
  const won = miniStep(m0, { kind: 'brush', cells });
  expect(won).toBe('cracked');
});

test('tumbler micro-game advances rings on aligned stops and penalizes misses', () => {
  const m0 = { game: 'tumbler', left: 15, ring: 0, deg: [5, 0, 355] } as const;
  const r1 = miniStep(m0, { kind: 'stop' });
  expect(r1).not.toBe('cracked');
  if (r1 !== 'cracked' && r1.game === 'tumbler') {
    expect(r1.ring).toBe(1);
    const r2 = miniStep(r1, { kind: 'stop' });
    if (r2 !== 'cracked') expect(miniStep(r2, { kind: 'stop' })).toBe('cracked');
  }
  const miss = miniStep({ game: 'tumbler', left: 15, ring: 0, deg: [180, 0, 0] }, { kind: 'stop' });
  if (miss !== 'cracked') expect(miss.left).toBe(13.5);
});

test('shred micro-game never starts solved and cracks when ordered', () => {
  const [m0] = startMini({ game: 'shred', note: 'Secret note' }, 42);
  expect(m0.game).toBe('shred');
  if (m0.game === 'shred') expect(m0.order).not.toEqual([0, 1, 2, 3, 4, 5]);
  const almost = { game: 'shred', left: 10, order: [1, 0, 2, 3, 4, 5], held: null } as const;
  const s1 = miniStep(almost, { kind: 'pick', strip: 0 });
  if (s1 !== 'cracked') expect(miniStep(s1, { kind: 'pick', strip: 1 })).toBe('cracked');
  expect(tickMini(almost, 12)).toBe('timeout');
});
