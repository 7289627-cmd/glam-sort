import { describe, expect, it } from 'vitest';
import { affordableUpgradeCount, nextUpgrade } from '../../src/core/cg-boutique';
import { initCgGame, stepCg } from '../../src/core/cg-engine';
import { packBoards, unpackBoards } from '../../src/core/cg-keep';
import { stageAhead } from '../../src/core/cg-navigation';
import type { CgAction, CgState } from '../../src/core/cg-types';
import { isTilePlayable } from '../../src/core/layouts';
import type { Tile } from '../../src/core/types';
import { defaultCgSave } from '../../src/platform/cg-save';
import { dice } from './cg-world';
import type { Roll } from './cg-world';

const DAY = '2026-12-25';
const magnet: CgAction = { type: 'booster', id: 'magnet', free: true };
const run = (s: CgState, ...actions: readonly CgAction[]): CgState => actions.reduce((at, a) => stepCg(at, a).state, s);
const fresh = (): CgState => initCgGame(defaultCgSave(), DAY);
function clear(s: CgState): CgState {
  let at = s;
  for (let i = 0; i < 40 && at.modal.kind !== 'clear'; i += 1) at = run(at, magnet);
  return at;
}
const cardPoints = (s: CgState): number => (s.modal.kind === 'clear' ? s.modal.pts : NaN);

/** Looks for threes, overlooks 3 tiles in 20, taps 1 time in 10 without looking, and never uses a booster. */
function beginnerTap(s: CgState, roll: Roll): Tile | undefined {
  const open = s.tiles.filter((t) => isTilePlayable(t, s.tiles));
  if (roll(10) === 0) return open[roll(open.length)];
  const seen = open.filter(() => roll(20) >= 3);
  const worth = (t: Tile): number => {
    const held = s.tray.filter((item) => item.kind === t.kind).length;
    const near = seen.filter((other) => other.kind === t.kind).length;
    return (held + near >= 3 ? 10 : 0) + held * 3 + near + roll(100) / 200;
  };
  const ranked = (seen.length > 0 ? seen : open).map((tile) => ({ tile, worth: worth(tile) }));
  return ranked.sort((a, b) => b.worth - a.worth)[0]?.tile;
}
function beginnerLoses(start: CgState, roll: Roll): boolean {
  let s = start;
  while (s.modal.kind === 'none') s = run(s, { type: 'pick', tileUid: beginnerTap(s, roll)?.uid ?? 0 });
  return s.modal.kind !== 'clear';
}

it('gives a new player a first board that beginners almost never lose', () => {
  const lost = Array.from({ length: 400 }, (_, i) => beginnerLoses(fresh(), dice(i))).filter(Boolean).length;
  expect(lost).toBeLessThanOrEqual(8);
});

it('gives stages 2 to 8 of a first visit in small steps, not one that throws new players out', () => {
  let s = clear(fresh());
  const lost = [2, 3, 4, 5, 6, 7, 8].map(() => {
    const start = run(s, { type: 'nextStage' });
    s = clear(start);
    return Array.from({ length: 400 }, (_, i) => beginnerLoses(start, dice(i))).filter(Boolean).length / 4;
  });
  // One board each, the one this player gets. Over many boards it is about 3 in 10 up to stage 7, then nearly 5.
  expect(lost[0]).toBeLessThan(24);
  for (const share of lost.slice(1, 6)) expect(share).toBeLessThan(36);
  expect(lost[6]).toBeLessThan(55);
});

describe('the win card', () => {
  const first = clear(fresh());
  const second = clear(run(first, { type: 'nextStage' }));

  it('shows everything won on this stage, and only on this stage', () => {
    expect(cardPoints(first)).toBe(first.score);
    expect(cardPoints(second)).toBe(second.score - first.score);
    expect(cardPoints(second)).toBeGreaterThan(480);
  });

  it('counts right after a reload, and opens boards kept by the version before', () => {
    const half = run(first, { type: 'nextStage' }, magnet);
    const text = packBoards(half);
    const back = unpackBoards(text, half.save, DAY);
    expect(back && cardPoints(clear(back))).toBe(cardPoints(second));
    const old = unpackBoards(text.replace(/"stageFrom":\d+,/, ''), half.save, DAY);
    expect(old).toMatchObject({ score: half.score, tiles: half.tiles, tray: half.tray, stageFrom: half.score });
    // Such a board counts what is won from then on, never the points of the stages before.
    expect(old && cardPoints(clear(old))).toBe(second.score - half.score);
    expect(text).toContain('"stageFrom":');
  });
});

it('names the stage that PLAY in the shop really opens', () => {
  const first = clear(fresh());
  const daily = run(fresh(), { type: 'startDaily' });
  const behind = run(clear(first), { type: 'nextStage' }, magnet, { type: 'startDaily' });
  for (const s of [fresh(), first, daily, clear(daily), behind, clear(behind)]) {
    const shop = run(s, { type: 'switchTab', tab: 'boutique' });
    expect(run(shop, { type: 'switchTab', tab: 'play' }).spec.wave).toBe(stageAhead(shop));
  }
});

it('counts the upgrades the stars buy together, not each one alone', () => {
  const levels = defaultCgSave().boutique;
  expect([0, 1, 2, 3, 4, 6].map((stars) => affordableUpgradeCount(stars, levels))).toEqual([0, 1, 2, 2, 3, 4]);
});

it('offers one upgrade at a time: every piece once, then nicer ones, until all 18 are there', () => {
  const offered: string[] = [];
  const costs: number[] = [];
  let levels = defaultCgSave().boutique;
  for (let next = nextUpgrade(levels); next !== null; next = nextUpgrade(levels)) {
    offered.push(next.st.id);
    costs.push(next.cost);
    levels = { ...levels, [next.st.id]: next.level + 1 };
  }
  expect(offered.slice(0, 6)).toEqual(['chandelier', 'espresso', 'perfume', 'handbag', 'vanity', 'crown']);
  expect(costs).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 7, 8, 8, 9, 10, 11, 12, 14]);
  expect(Object.values(levels)).toEqual([3, 3, 3, 3, 3, 3]);
});
