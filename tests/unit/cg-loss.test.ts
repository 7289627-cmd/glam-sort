import { describe, expect, it, vi } from 'vitest';
import { initCgGame, stepCg } from '../../src/core/cg-engine';
import type { CgAction, CgState } from '../../src/core/cg-types';
import { isTilePlayable } from '../../src/core/layouts';
import type { Charges } from '../../src/core/types';
import { defaultCgSave } from '../../src/platform/cg-save';
import { renderCgModal } from '../../src/view/cg-overlays';

const DAY = '2026-12-24';
const run = (s: CgState, ...actions: readonly CgAction[]): CgState => actions.reduce((at, a) => stepCg(at, a).state, s);
const restart: CgAction = { type: 'restart' };
const map: CgAction = { type: 'switchTab', tab: 'map' };
const play: CgAction = { type: 'switchTab', tab: 'play' };
const daily: CgAction = { type: 'startDaily', dayKey: DAY };
const sum = (c: Charges): number => c.undo + c.magnet + c.shuffle;
/** Without the ones in the bank: a win streak pays into it too. */
const own = (s: CgState): number => sum(s.charges) - sum(s.save.bonus);

function clearStages(s: CgState, count: number): CgState {
  let at = s;
  for (let done = 0; done < count; done += 1) {
    while (at.modal.kind !== 'clear') at = run(at, { type: 'booster', id: 'magnet', free: true });
    at = run(at, { type: 'nextStage' });
  }
  return at;
}
/** Fills the tray, uses the Continue and fills it again. */
function lose(s: CgState): CgState {
  let at = s;
  for (let i = 0; i < 60 && at.modal.kind !== 'gameover'; i += 1) {
    if (at.modal.kind === 'revive') at = run(at, { type: 'revive' });
    const held = (kind: string): number => at.tray.filter((t) => t.kind === kind).length;
    const open = at.tiles.filter((t) => isTilePlayable(t, at.tiles));
    const next = open.find((t) => held(t.kind) < 2) ?? open[0];
    if (next) at = run(at, { type: 'pick', tileUid: next.uid });
  }
  expect(at.modal.kind).toBe('gameover');
  return at;
}
const stageSix = clearStages(initCgGame(defaultCgSave(), DAY), 5);

it('does not call out a new best as if losing were a prize', () => {
  vi.stubGlobal('document', { documentElement: { dataset: {} } });
  const lost = lose(stageSix);
  expect(lost.modal).toMatchObject({ isNewBest: true });
  const card = renderCgModal(lost, false);
  expect(card).toContain('>STAGE OVER<');
  expect(card).toContain(`<span>NEW BEST ${lost.score.toLocaleString()}</span>`);
  vi.unstubAllGlobals();
});

describe('losing a stage', () => {
  it('gives back every booster won on the way there', () => {
    expect(stageSix.spec.wave).toBe(6);
    expect(sum(stageSix.charges)).toBeGreaterThan(8);
    const lost = lose(stageSix);
    expect(run(lost, restart).charges).toEqual(stageSix.charges);
    expect(run(lost, map).charges).toEqual(stageSix.charges);
    const used = run(stageSix, { type: 'booster', id: 'shuffle' }, { type: 'booster', id: 'magnet' });
    expect(run(lose(used), restart).charges).toEqual(stageSix.charges);
    expect(run(lost, restart)).toMatchObject({ score: 0, cleared: 0, revivesLeft: 1 });
  });

  it('never adds boosters, however often it happens and wherever the next try starts', () => {
    let at = stageSix;
    for (let i = 0; i < 5; i += 1) {
      at = run(lose(at), restart);
      expect(at.charges).toEqual(stageSix.charges);
    }
    for (const stage of [3, 6, 2, 5]) at = run(lose(at), map, { type: 'startStage', stage });
    expect(at.charges).toEqual(stageSix.charges);
    for (let i = 0; i < 5; i += 1) at = run(lose(run(at, daily)), map, play);
    expect(at.charges).toEqual(stageSix.charges);
  });

  it('does not pay for the same score twice, but still pays for a higher one', () => {
    const tier = stageSix.tierIndex;
    let at = run(lose(stageSix), restart);
    expect(at.tierIndex).toBe(tier);
    while (at.score < 6000) at = clearStages(at, 1);
    expect(own(at)).toBe(own(stageSix));
    while (at.tierIndex === tier) at = clearStages(at, 1);
    expect(own(at)).toBe(own(stageSix) + at.tierIndex - tier);
  });

  it('does not bring back Boutique boosters that were used', () => {
    const undo: CgAction = { type: 'booster', id: 'undo' };
    let at = initCgGame({ ...defaultCgSave(), bonus: { undo: 1, magnet: 1, shuffle: 0 } }, DAY);
    for (let i = 0; i < 3; i += 1) at = run(at, { type: 'pick', tileUid: 1 }, undo);
    expect(at.save.bonus.undo).toBe(0);
    expect(run(lose(at), restart).charges).toEqual({ undo: 2, magnet: 3, shuffle: 2 });
  });
});

const magnet: CgAction = { type: 'booster', id: 'magnet', free: true };
const pick: CgAction = {
  type: 'pick',
  tileUid: stageSix.tiles.find((t) => isTilePlayable(t, stageSix.tiles))?.uid ?? 0,
};
const clear = (s: CgState): CgState => {
  let at = s;
  while (at.modal.kind !== 'clear') at = run(at, magnet);
  return at;
};
const five = [magnet, magnet, magnet, magnet, magnet];
const start = run(stageSix, pick);
const plus = (c: Charges, undo: number, more: number, shuffle: number): Charges => ({
  undo: c.undo + undo,
  magnet: c.magnet + more,
  shuffle: c.shuffle + shuffle,
});

describe('boosters won in the daily', () => {
  it('go on to the stage that waits, whichever way the player leaves', () => {
    const done = clear(run(start, daily));
    expect(done.charges).toEqual(plus(start.charges, 1, 3, 1));
    for (const back of [
      run(done, { type: 'nextStage' }),
      run(done, play),
      run(done, map, { type: 'startStage', stage: 6 }),
    ]) {
      expect(back.charges).toEqual(done.charges);
      expect([back.tiles, back.tray, back.score]).toEqual([start.tiles, start.tray, start.score]);
      expect(run(lose(back), restart).charges).toEqual(done.charges);
    }
    const midway = run(start, daily, ...five);
    expect(midway.tierIndex).toBeGreaterThan(0);
    expect(run(midway, play).charges).toEqual(midway.charges);
  });

  it('are kept after a lost daily and never paid twice', () => {
    const tried = run(start, daily, ...five);
    let at = lose(tried);
    const won = at.charges;
    for (let i = 0; i < 4; i += 1) {
      at = run(at, map, play);
      expect(at).toMatchObject({ mode: 'journey', charges: won, tray: start.tray });
      at = run(at, daily);
      expect(at).toMatchObject({ mode: 'daily', score: 0, cleared: 0, tray: [], charges: won });
      at = lose(run(at, magnet, magnet, magnet));
    }
    expect(run(clear(run(at, restart)), play).charges).toEqual(plus(start.charges, 1, 3, 1));
  });
});

describe('Restart Stage in the settings', () => {
  const pause: CgAction = { type: 'openModal', kind: 'pause' };
  it('keeps won boosters that are left and does not bring back used ones', () => {
    const { charges } = stageSix;
    expect(run(stageSix, pause, restart).charges).toEqual(charges);
    let used = stageSix;
    for (let i = 0; i < 2; i += 1)
      used = run(used, { type: 'booster', id: 'magnet' }, { type: 'booster', id: 'shuffle' });
    const back = run(used, pause, restart);
    expect(back.charges).toEqual({ ...charges, magnet: charges.magnet - 2, shuffle: charges.shuffle - 2 });
    expect(back).toMatchObject({ score: 0, tierIndex: stageSix.tierIndex });
    expect(run(lose(back), restart).charges).toEqual(back.charges);
    let empty = stageSix;
    while (empty.charges.magnet > 0) empty = run(empty, { type: 'booster', id: 'magnet' });
    expect(run(empty, pause, restart).charges.magnet).toBe(2);
  });
});

describe('PLAY during the daily', () => {
  it('opens the highest stage when none is waiting, and the daily stays as it was left', () => {
    const today = run(initCgGame(defaultCgSave(), DAY), daily, { type: 'pick', tileUid: 1 });
    for (const back of [
      run(today, play),
      run(today, { type: 'switchTab', tab: 'boutique' }, play),
      run(today, map, play),
    ]) {
      expect(back).toMatchObject({
        mode: 'journey',
        tab: 'play',
        score: 0,
        charges: { undo: 2, magnet: 2, shuffle: 2 },
      });
      expect(back.spec.wave).toBe(1);
      const again = run(back, daily);
      expect([again.mode, again.tiles, again.tray]).toEqual(['daily', today.tiles, today.tray]);
    }
  });
});

it('the losing cards name the daily, show the final score and promise only what is kept', () => {
  vi.stubGlobal('document', { documentElement: { dataset: {} } });
  const full = (s: CgState): CgState => ({
    ...s,
    score: 4321,
    modal: { kind: 'revive', toBest: 0, beatingBest: false },
  });
  const today = run(stageSix, daily);
  const alone = { ...stageSix, save: { ...stageSix.save, winStreak: 1 } };
  expect(renderCgModal(full(alone), false)).toMatch(/KEEP STAGE 6 GOING\?[^]*4,321[^]*and play on\.[^]*TRY AGAIN/);
  expect(renderCgModal(full(today), false)).toMatch(/KEEP THE DAILY GOING\?[^]*TRY AGAIN/);
  expect(renderCgModal({ ...full(alone), combo: 3 }, true)).toMatch(/keep your ×3 streak\.[^]*WATCH AD · CONTINUE/);
  expect(renderCgModal(lose(today), false)).toContain('DAILY OVER');
  expect(renderCgModal(lose(stageSix), false)).toContain(
    'Your score and your wins in a row start again. Your boosters stay.',
  );
  vi.unstubAllGlobals();
});
