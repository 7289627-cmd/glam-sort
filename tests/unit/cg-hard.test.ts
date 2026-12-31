import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { initCgGame, stepCg } from '../../src/core/cg-engine';
import { hardDeal, hardness } from '../../src/core/cg-hard';
import { liveStreak } from '../../src/core/cg-stage';
import type { CgAction, CgSave, CgState } from '../../src/core/cg-types';
import { isTilePlayable } from '../../src/core/layouts';
import { nextRand } from '../../src/core/levels';
import { defaultCgSave } from '../../src/platform/cg-save';
import { renderCgModal, renderStagesMap } from '../../src/view/cg-overlays';
import { boardOf, choose, followsThrough, play } from './cg-players';

const HARD = [10, 14, 18, 21, 24, 27, 30, 33, 36];
const DAY = '2026-12-31';
const run = (s: CgState, ...actions: readonly CgAction[]): CgState => actions.reduce((at, a) => stepCg(at, a).state, s);
const at = (save: Partial<CgSave>): CgState => initCgGame({ ...defaultCgSave(), ...save }, DAY);
function clear(s: CgState): CgState {
  let now = s;
  while (now.modal.kind !== 'clear') now = run(now, { type: 'booster', id: 'magnet', free: true });
  return now;
}
function fill(s: CgState): CgState {
  let now = s;
  while (now.modal.kind === 'none') {
    const held = (kind: string): number => now.tray.filter((t) => t.kind === kind).length;
    const open = now.tiles.filter((t) => isTilePlayable(t, now.tiles));
    now = run(now, { type: 'pick', tileUid: (open.find((t) => held(t.kind) < 2) ?? open[0])?.uid ?? 0 });
  }
  return now;
}
/** The careful player with the two power-ups of each kind everybody starts with, used when one place is left. */
function withHelp(start: CgState, seed: number): boolean {
  let s = start;
  let dice = seed;
  while (s.modal.kind === 'none') {
    const id = s.tray.length < 6 ? undefined : (['magnet', 'shuffle', 'undo'] as const).find((b) => s.charges[b] > 0);
    const [luck, next] = nextRand(dice);
    dice = next;
    s = run(s, id !== undefined ? { type: 'booster', id } : { type: 'pick', tileUid: choose(s, 'careful', luck) });
  }
  return s.modal.kind === 'clear';
}

beforeAll(() => void vi.stubGlobal('document', { documentElement: { dataset: {} } }));
afterAll(() => void vi.unstubAllGlobals());

describe('the stages that are hard on purpose', () => {
  it('say so on the stage list, on the card before them and on the card after them', () => {
    const list = renderStagesMap(at({ unlockedStage: 36 }));
    expect(list.match(/>(SUPER )?HARD</g)).toHaveLength(HARD.length);
    expect(renderCgModal(clear(at({ unlockedStage: 9 })), false)).toContain('PLAY STAGE 10 · HARD');
    expect(renderCgModal(clear(at({ unlockedStage: 18 })), false)).toContain('SUPER HARD STAGE 18 CLEAR!');
    for (let stage = 1; stage <= 40; stage += 1) expect(hardness(stage, 'journey') !== null).toBe(HARD.includes(stage));
    expect(hardness(10, 'daily')).toBeNull();
  });

  it.each(HARD)('are mostly lost without help, but planning or a power-up is enough: stage %i', (stage) => {
    const deals = Array.from({ length: 24 }, (_, i) => boardOf(stage, i + 1));
    const won = (how: (s: CgState, i: number) => boolean): number => deals.filter(how).length / deals.length;
    expect(won((s, i) => play(s, 'careful', i + 1).won)).toBeLessThan(
      hardness(stage, 'journey') === 'HARD' ? 0.6 : 0.3,
    );
    expect(won((s, i) => play(s, 'expert', i + 1).won)).toBe(1);
    expect(won((s, i) => withHelp(s, i + 1))).toBeGreaterThan(0.9);
    expect(won((s) => followsThrough(s))).toBe(1);
  });

  it('give an ordinary deal after two lost tries', () => {
    expect([0, 1, 2, 3, 4, 5].map((lost) => hardDeal(10, 7, lost) !== null)).toEqual([
      true,
      true,
      false,
      true,
      true,
      false,
    ]);
    expect(hardDeal(9, 7, 0)).toBeNull();
  });
});

describe('new stages cleared in a row', () => {
  it('give a power-up every third time, a Magnet first, then a Shuffle, then an Undo', () => {
    let s = at({ unlockedStage: 2 });
    const bank: string[] = [];
    for (let i = 1; i <= 9; i += 1) {
      const [before, won] = [s.save.bonus, clear(s)];
      expect(won.modal).toMatchObject({ streak: i });
      const { undo, magnet, shuffle } = won.save.bonus;
      if (undo + magnet + shuffle > before.undo + before.magnet + before.shuffle) {
        bank.push(`${i}: ${undo} ${magnet} ${shuffle}`);
        expect(renderCgModal(won, false)).toMatch(new RegExp(`${i} wins in a row: \\+1 free`));
      }
      s = run(won, { type: 'nextStage' });
    }
    expect(bank).toEqual(['3: 0 1 0', '6: 0 1 1', '9: 1 1 1']);
  });

  it('end with a lost try, also when the player starts again right on the first losing card', () => {
    const full = fill(at({ unlockedStage: 4, winStreak: 2 }));
    expect(full.modal.kind).toBe('revive');
    expect(renderCgModal(full, true)).toMatch(/keep your 2 wins in a row\.[^]*data-act="restart"/);
    expect(full.save, 'not before it is lost').toMatchObject({ winStreak: 2, losses: 0 });
    expect(run(full, { type: 'revive' }).save.winStreak, 'a Continue keeps it').toBe(2);
    const again = run(full, { type: 'restart' });
    expect(again.save).toMatchObject({ winStreak: 0, losses: 1 });
    expect(again).toMatchObject({ modal: { kind: 'none' }, tray: [], cleared: 0, score: 0 });
    const twice = fill(run(fill(again), { type: 'revive' }));
    expect(twice.modal.kind).toBe('gameover');
    expect(twice.save.losses).toBe(2);
    expect(run(twice, { type: 'restart' }).save.losses, 'counted once').toBe(2);
    expect(clear(run(twice, { type: 'restart' })).save).toMatchObject({ winStreak: 1, losses: 0 });
  });

  it('are not touched by an old stage or by the daily', () => {
    const s = at({ unlockedStage: 5, winStreak: 2, losses: 1 });
    for (const go of [{ type: 'startStage', stage: 2 }, { type: 'startDaily' }] as const) {
      const old = run(s, go);
      for (const end of [clear(old), run(fill(old), { type: 'restart' })])
        expect(end.save).toMatchObject({ winStreak: 2, losses: 1 });
      expect(renderCgModal(clear(old), false)).not.toContain('ins in a row');
    }
  });
});

it('the losing card says how close it was, and only when it was close', () => {
  const full = fill(at({}));
  const close = (left: number): string => renderCgModal({ ...full, cleared: full.totalTriples - left }, false);
  expect(full.totalTriples - full.cleared, 'a full tray never leaves fewer than four').toBeGreaterThan(3);
  expect(close(Math.floor(full.totalTriples / 3))).toMatch(/ONLY \d MATCHES LEFT!/);
  expect(close(Math.floor(full.totalTriples / 3) + 1)).toContain('KEEP STAGE 1 GOING?');
});

it('forgives one missed day of the daily, not two, and remembers the best streak', () => {
  const after = (missed: number): CgSave => {
    const dayKey = `2026-12-${20 + 1 + missed}`;
    const s = initCgGame({ ...defaultCgSave(), dailyDoneDay: '2026-12-20', dailyStreak: 4, dailyBest: 7 }, dayKey);
    expect(liveStreak(s)).toBe(missed < 2 ? 4 : 0);
    const won = clear(run(s, { type: 'startDaily', dayKey }));
    expect(renderCgModal(won, false)).toContain(`DAILY STREAK ${won.save.dailyStreak} · BEST 7`);
    return won.save;
  };
  expect([0, 1, 2].map((missed) => after(missed).dailyStreak)).toEqual([5, 5, 1]);
  expect(after(2).dailyBest).toBe(7);
});
