import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CG_LAYOUTS } from '../../src/core/cg-layouts';
import type { CgState } from '../../src/core/cg-types';
import { boardOf, followsThrough, play, PLAYERS } from './cg-players';
import type { Player, Try } from './cg-players';

/*
 * cg-curve.md says how often each made-up player loses each stage. This test plays a part of those games again, so a
 * change to a board, to its mix or to the rules shows up here. To measure everything again (about a quarter of an hour):
 *   CURVE=2000 npx vitest run tests/unit/cg-curve.test.ts
 */
const FILE = new URL('./cg-curve.md', import.meta.url);
const GAMES = Number(process.env['CURVE'] ?? 0);
const SAMPLE = 24;
const HEAD = `# How hard the stages are

Every stage was played ${GAMES} times by each of three made-up players (cg-players.ts), with the real rules, without
boosters and without a Continue. The numbers are the tries lost in a hundred. The careless player taps on at sight, the
careful one finishes sets and digs, the expert plans every set. "No match" counts the careful player's tries that ended
before a single match. "First ${SAMPLE}" is how many of the first ${SAMPLE} tries each of them lost: the test plays those again.

| Stage | Board | Tiles | Kinds | ? | Frozen | Careless | Careful | Expert | No match | First ${SAMPLE} |
| ----: | :---- | ----: | ----: | --: | -----: | -------: | ------: | -----: | -------: | :------- |
`;

const tries = (stage: number, player: Player, games: number): readonly Try[] =>
  Array.from({ length: games }, (_, i) => play(boardOf(stage, i + 1), player, i + 1));
const lost = (all: readonly Try[]): number => all.filter((t) => !t.won).length;
const sample = (all: readonly (readonly Try[])[]): string => all.map((t) => lost(t.slice(0, SAMPLE))).join(' ');
const facts = (s: CgState): readonly (string | number)[] => [
  s.spec.layoutName,
  s.tiles.length,
  s.spec.kinds,
  s.spec.mysteryCount,
  s.tiles.filter((t) => t.ice).length,
];

function row(stage: number): string {
  const all = PLAYERS.map((p) => tries(stage, p, GAMES));
  const share = all.map((t) => ((lost(t) / GAMES) * 100).toFixed(1));
  const blank = (all[1] ?? []).filter((t) => t.matches === 0).length;
  return `| ${[stage, ...facts(boardOf(stage, 1)), ...share, blank, sample(all)].join(' | ')} |`;
}
/** Lets the test runner breathe between stages. */
const pause = (): Promise<void> => new Promise((go) => void setTimeout(go, 0));

it.runIf(GAMES > 0)(
  'measures every stage again',
  async () => {
    const rows: string[] = [];
    for (let stage = 1; stage <= CG_LAYOUTS.length; stage += 1) {
      rows.push(row(stage));
      await pause();
    }
    writeFileSync(FILE, `${HEAD}${rows.join('\n')}\n`);
  },
  7_200_000,
);

type Row = Readonly<{
  stage: number;
  facts: string;
  careless: number;
  careful: number;
  expert: number;
  blank: number;
  sample: string;
}>;
const table = (): readonly Row[] =>
  readFileSync(FILE, 'utf8')
    .split('\n')
    .map((line) => line.split('|').map((cell) => cell.trim()))
    .filter((cells) => Number(cells[1]) > 0)
    .map((c) => ({
      stage: Number(c[1]),
      facts: c.slice(2, 7).join(),
      careless: Number(c[7]),
      careful: Number(c[8]),
      expert: Number(c[9]),
      blank: Number(c[10]),
      sample: c[11] ?? '',
    }));

describe.skipIf(GAMES > 0)('the 36 stages', () => {
  const rows = GAMES > 0 ? [] : table();
  const careful = (stage: number): number => rows[stage - 1]?.careful ?? NaN;

  it('are all in the table and still play as they were measured', async () => {
    expect(rows.map((r) => r.stage)).toEqual(CG_LAYOUTS.map((_, i) => i + 1));
    for (const r of rows) {
      expect(r.facts, `stage ${r.stage}`).toBe(facts(boardOf(r.stage, 1)).join());
      const again = sample(PLAYERS.map((p) => tries(r.stage, p, SAMPLE)));
      expect(again, `the first ${SAMPLE} tries of stage ${r.stage}`).toBe(r.sample);
      await pause();
    }
  }, 300_000);

  it('can always be cleared, and always open with moves to make', () => {
    for (const { stage, blank, expert } of rows) {
      for (let n = 1; n <= 40; n += 1) expect(followsThrough(boardOf(stage, n)), `stage ${stage}, try ${n}`).toBe(true);
      if (stage > 18) expect(blank, `stage ${stage}: tries that ended before a match`).toBe(0);
      expect(expert, `stage ${stage}: planning ahead pays`).toBeLessThan(6);
    }
  });

  it('breathe from stage 19 on: every sixth is a peak, higher than the last one, with a rest behind it', () => {
    const peaks = [24, 30, 36];
    for (const peak of peaks) {
      const before = [1, 2, 3, 4, 5].map((n) => careful(peak - n));
      expect(careful(peak), `stage ${peak}`).toBeGreaterThan(Math.max(...before));
      expect(careful(peak - 5), `the rest before stage ${peak}`).toBeLessThan(careful(peak - 6) * 0.6);
      expect(careful(peak - 5), 'a rest is the lightest or nearly').toBeLessThan(Math.min(...before) + 6);
    }
    expect(peaks.map(careful)).toEqual(peaks.map(careful).toSorted((a, b) => a - b));
  });
});
