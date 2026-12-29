import { describe, expect, it } from 'vitest';
import { initCgGame, stepCg } from '../../src/core/cg-engine';
import { packBoards, unpackBoards } from '../../src/core/cg-keep';
import type { CgAction, CgState } from '../../src/core/cg-types';
import { cgEarlierLayout } from '../../src/core/cg-layouts';
import { cgSpecOn, cgWaveSpec } from '../../src/core/cg-stage';
import { isTilePlayable } from '../../src/core/layouts';
import { buildBoardFromLayout } from '../../src/core/levels';
import { defaultCgSave } from '../../src/platform/cg-save';

const DAY = '2026-12-24';
const daily: CgAction = { type: 'startDaily', dayKey: DAY };
const magnet: CgAction = { type: 'booster', id: 'magnet', free: true };
const run = (s: CgState, ...actions: readonly CgAction[]): CgState => actions.reduce((at, a) => stepCg(at, a).state, s);
const open = (stage = 6, tag = ''): CgState =>
  initCgGame({ ...defaultCgSave(), tag, unlockedStage: stage, bonus: { undo: 1, magnet: 0, shuffle: 2 } }, DAY);

function pick(s: CgState, most = 2): CgState {
  const held = (kind: string): number => s.tray.filter((t) => t.kind === kind).length;
  const tile = s.tiles.find((t) => isTilePlayable(t, s.tiles) && held(t.kind) < most);
  return tile ? run(s, { type: 'pick', tileUid: tile.uid }) : s;
}
function fill(s: CgState): CgState {
  let at = s;
  for (let i = 0; i < 7 && at.modal.kind === 'none'; i += 1) at = pick(at);
  return at;
}
function clear(s: CgState): CgState {
  let at = s;
  for (let i = 0; i < 40 && at.modal.kind !== 'clear'; i += 1) at = run(at, magnet);
  return at;
}
const reload = (s: CgState, today = DAY): CgState | null => unpackBoards(packBoards(s), s.save, today);
const board = (s: CgState): CgState => ({ ...s, adCooldown: 0 });

describe('a reload', () => {
  const stage = pick(run(open(), magnet, { type: 'tick', dt: 0.2 }));
  const today = pick(run(stage, daily, magnet));

  it('brings back the stage, the daily and the board waiting behind it, to the last detail', () => {
    for (const s of [stage, today, run(today, { type: 'switchTab', tab: 'play' })]) expect(reload(s)).toEqual(board(s));
    expect(reload(run(stage, { type: 'openModal', kind: 'pause' }))).toEqual(stage);
    expect(stage.score).toBeGreaterThan(0);
    expect(stage.tray).toHaveLength(1);
  });

  it('cannot be used to get out of a full tray', () => {
    const full = fill(open());
    expect(full.modal.kind).toBe('revive');
    expect(reload(full)).toEqual(full);
    const second = fill(run(full, { type: 'revive' }));
    expect(second.modal.kind).toBe('gameover');
    expect(reload(second)).toEqual(second);
    expect(reload(run(full, { type: 'giveUp' }))?.modal.kind).toBe('gameover');
  });

  it('goes on to the next stage after a cleared one, with the score and the boosters', () => {
    const won = clear(stage);
    const next = reload(won);
    expect(next).toMatchObject({
      score: won.score,
      charges: won.charges,
      pendingClear: false,
      modal: { kind: 'none' },
    });
    expect(next?.spec.wave).toBe(7);
    expect(reload(clear(run(open(), { type: 'startStage', stage: 2 })))?.spec.wave).toBe(6);
  });

  it('drops the daily of an earlier day but keeps the stage behind it', () => {
    expect(reload(today, '2026-12-25')).toEqual({ ...board(stage), today: '2026-12-25', dayKey: '2026-12-25' });
    expect(reload(run(open(1), daily, magnet), '2026-12-25')).toBeNull();
  });
});

it('does not hold back a player who is further along by now', () => {
  const untouched = run(open(1), { type: 'refreshDay', dayKey: DAY });
  const further = { ...untouched.save, unlockedStage: 9 };
  expect(unpackBoards(packBoards(untouched), further, DAY)?.spec.wave).toBe(9);
  expect(unpackBoards(packBoards(pick(untouched)), further, DAY)?.spec.wave).toBe(1);
});

describe('a saved board that cannot be trusted opens a fresh stage', () => {
  const s = pick(run(open(6, 'mine'), magnet));
  const text = packBoards(s);

  it('because it belongs to another portal account', () => {
    expect(unpackBoards(text, { ...s.save, tag: 'someone else' }, DAY)).toBeNull();
    expect(unpackBoards(text, s.save, DAY)).not.toBeNull();
    const early = packBoards({ ...s, save: { ...s.save, tag: '' } });
    expect(unpackBoards(early, s.save, DAY), 'played before the portal answered').not.toBeNull();
    const back = stepCg(s, { type: 'adoptSave', save: { ...defaultCgSave(), tag: 'someone else' } }).state;
    expect([back.spec.wave, back.score, back.tray.length]).toEqual([1, 0, 0]);
  });

  it('because it is damaged', () => {
    const uid = s.tiles[0]?.uid ?? 0;
    const kind = s.tiles[0]?.kind ?? '';
    const broken: readonly string[] = [
      '',
      'null',
      '[]',
      '{"tag":"mine"}',
      text.slice(0, -40),
      text.replace('"wave":6', '"wave":9'),
      text.replace('"cleared":1', '"cleared":2'),
      text.replace(/"score":\d+/, '"score":-5'),
      text.replace(/"magnet":2/, '"magnet":"lots"'),
      text.replace(`"kind":"${kind}"`, '"kind":"goose"'),
      text.replace(`"uid":${uid},`, '"uid":9999,'),
      text.replace(/"x":\d+/, '"x":77'),
      text.replace('"over":false', '"over":true'),
      text.replace('"parked":null', '"parked":{}'),
    ];
    for (const bad of broken) {
      expect(bad).not.toBe(text);
      expect(unpackBoards(bad, s.save, DAY), bad.slice(0, 60)).toBeNull();
    }
    expect(unpackBoards(null, s.save, DAY)).toBeNull();
  });
});

describe('a stage begun before it got a new picture', () => {
  const dealt = (stage: number): CgState => {
    const spec = cgSpecOn(cgEarlierLayout(stage), stage, 'journey');
    const [tiles, seed, nextUid] = buildBoardFromLayout(cgEarlierLayout(stage).slots, spec, 77, false);
    return { ...open(stage), score: 9000, spec, tiles, seed, nextUid, totalTriples: spec.triples };
  };

  it('is played to its end on the board it was begun on, and the next one is new', () => {
    for (const stage of [3, 5, 10, 14, 16, 19, 21, 22, 36]) {
      const begun = pick(run(dealt(stage), magnet));
      const back = reload(begun);
      if (!back) throw Error(`Stage ${stage} was thrown away`);
      expect(back.spec, 'the old places, and a phone may turn them as before').not.toEqual(open(stage).spec);
      expect(back).toEqual(board(begun));
      expect(clear(back).modal.kind).toBe('clear');
      const next = run(clear(back), { type: 'nextStage' });
      expect(next.spec).toEqual(cgWaveSpec(stage + 1, 'journey'));
    }
  });

  it('shows the new board if nothing was taken yet, and keeps the score', () => {
    const back = reload(dealt(22));
    expect(back).toMatchObject({ score: 9000, spec: open(22).spec, totalTriples: open(22).totalTriples });
    expect(back?.tiles).toHaveLength(open(22).tiles.length);
    expect(clear(back ?? open(1)).modal.kind).toBe('clear');
  });
});
