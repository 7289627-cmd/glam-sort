import { expect, it } from 'vitest';
import { initCgGame, stepCg } from '../../src/core/cg-engine';
import { packBoards, unpackBoards } from '../../src/core/cg-keep';
import { DAILY_LAYOUT, dailyLayout } from '../../src/core/cg-layouts';
import { dailyPicture } from '../../src/core/cg-navigation';
import { cgSpecOn } from '../../src/core/cg-stage';
import type { CgAction, CgState } from '../../src/core/cg-types';
import { buildBoardFromLayout } from '../../src/core/levels';
import { defaultCgSave } from '../../src/platform/cg-save';
import { followsThrough } from './cg-players';

const magnet: CgAction = { type: 'booster', id: 'magnet', free: true };
const run = (s: CgState, ...actions: readonly CgAction[]): CgState => actions.reduce((at, a) => stepCg(at, a).state, s);
function clear(s: CgState): CgState {
  let at = s;
  for (let i = 0; i < 40 && at.modal.kind !== 'clear'; i += 1) at = run(at, magnet);
  return at;
}
/** Real calendar days, so that the ends of months, years and a leap February are in it. */
const days = (from: string, count: number): readonly string[] =>
  Array.from({ length: count }, (_, i) => new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10));
const dailyOn = (dayKey: string): CgState => run(initCgGame(defaultCgSave(), dayKey), { type: 'startDaily', dayKey });

it('shows twelve pictures in turn, never the same one two days in a row, over every kind of year end', () => {
  for (const from of ['2026-12-20', '2028-02-20', '2027-02-20', '2100-02-20', '2099-12-25']) {
    const ids = days(from, 36).map((day) => dailyLayout(day).id);
    expect(new Set(ids.slice(0, 12)).size, from).toBe(12);
    expect(ids.slice(12, 24), from).toEqual(ids.slice(0, 12));
    expect(ids.slice(24), from).toEqual(ids.slice(0, 12));
  }
  expect(dailyLayout('not a day')).toBe(DAILY_LAYOUT);
});

it('can be cleared on every picture, and opens with a match', () => {
  for (const day of days('2027-01-01', 48)) {
    const s = dailyOn(day);
    expect(s.spec.layoutId).toBe(dailyLayout(day).id);
    expect(s.tiles).toHaveLength(dailyLayout(day).slots.length);
    expect(followsThrough(s), day).toBe(true);
    expect(clear(s).modal, day).toMatchObject({ kind: 'clear', isDaily: true, bonusStars: 5 });
  }
});

/** The daily of the older version: always the first picture. Its text does not name it. */
function oldDaily(day: string): CgState {
  const spec = cgSpecOn(DAILY_LAYOUT, 1, 'daily');
  const [tiles, seed, nextUid] = buildBoardFromLayout(DAILY_LAYOUT.slots, { ...spec, kinds: 12 }, 77, false);
  return { ...dailyOn(day), spec, tiles, seed, nextUid, totalTriples: spec.triples };
}
const packOld = (s: CgState): string => packBoards(s).replaceAll(/"picture":"[^"]*",/g, '');

it('plays a daily to its end on the board it was begun on before the pictures changed', () => {
  const day = days('2027-01-01', 12).find((key) => dailyLayout(key) !== DAILY_LAYOUT) ?? '';
  const old = oldDaily(day);
  const begun = run(old, magnet, magnet);
  expect(dailyPicture(begun), 'the banner shows the board that PLAY DAILY opens').toBe(DAILY_LAYOUT);
  expect(dailyPicture(old)).toBe(dailyLayout(day));
  const back = unpackBoards(packOld(begun), begun.save, day);
  expect(back).toEqual(begun);
  expect(back && clear(back).modal).toMatchObject({ kind: 'clear', isDaily: true });
  // Nobody touched this one yet, so it can be today's picture.
  expect(unpackBoards(packOld(old), old.save, day)?.spec.layoutId).toBe(dailyLayout(day).id);
});

it('knows the picture down to the last three pieces, when several pictures have a place for them', () => {
  for (const day of days('2027-01-01', 24)) {
    for (const [s, pack] of [
      [oldDaily(day), packOld],
      [dailyOn(day), packBoards],
    ] as const) {
      let at = s;
      while (at.tiles.length > 3) at = run(at, magnet);
      expect(unpackBoards(pack(at), at.save, day)?.spec.layoutId, day).toBe(s.spec.layoutId);
    }
  }
});

it('brings no ad by itself before stage 5 is cleared, and none after a daily', () => {
  let s = initCgGame(defaultCgSave(), '2027-01-01');
  const ads: number[] = [];
  for (let stage = 1; stage <= 7; stage += 1) {
    const next = stepCg(clear(s), { type: 'nextStage' });
    if (next.ad !== undefined) ads.push(stage);
    s = next.state;
  }
  expect(ads, 'the first one, and then a pause').toEqual([5]);
  const daily = clear(run(s, { type: 'startDaily' }, { type: 'tick', dt: 200 }));
  expect(stepCg(daily, { type: 'nextStage' }).ad).toBeUndefined();
});

it('sells one piece on the win card, and PLAY goes on from there', () => {
  const won = clear(initCgGame(defaultCgSave(), '2027-01-01'));
  const got = run(won, { type: 'upgradeStation', id: 'chandelier' });
  expect(got.modal).toMatchObject({ kind: 'clear', bought: 'chandelier' });
  expect(got.save.stars).toBe(won.save.stars - 1);
  expect(got.charges.magnet).toBe(won.charges.magnet + 1);
  expect(run(got, { type: 'switchTab', tab: 'play' })).toMatchObject({ spec: { wave: 2 }, modal: { kind: 'none' } });
  // In the shop itself no card is open, and none opens.
  const shop = run(won, { type: 'switchTab', tab: 'boutique' }, { type: 'upgradeStation', id: 'chandelier' });
  expect(shop.modal).toEqual({ kind: 'none' });
});

it('takes no more stars than the button said, also when another tab has bought meanwhile', () => {
  const won = clear(initCgGame(defaultCgSave(), '2027-01-01'));
  const rich: CgState = { ...won, save: { ...won.save, stars: 8, boutique: { ...won.save.boutique, chandelier: 1 } } };
  expect(run(rich, { type: 'upgradeStation', id: 'chandelier', price: 1 }).save.stars).toBe(8);
  expect(run(rich, { type: 'upgradeStation', id: 'chandelier', price: 4 }).save.stars).toBe(4);
});
