import { afterAll, expect, it, vi } from 'vitest';
import { BOUTIQUE_STATIONS } from '../../src/core/cg-boutique';
import type { CgSave } from '../../src/core/cg-types';
import { BOOSTERS, buildDevices, devices, dice, happen, reload, startOver, world } from './cg-world';

const SEEDS = 600;
const STEPS = 45;

const spent = (s: CgSave): number =>
  BOUTIQUE_STATIONS.reduce((sum, st) => sum + st.costs.slice(0, s.boutique[st.id]).reduce((a, b) => a + b, 0), 0);
const worth = (s: CgSave): number => s.stars + spent(s);
const count = (ids: readonly string[], id: string): number => ids.filter((x) => x === id).length;
const owned = (s: CgSave): string[] => BOUTIQUE_STATIONS.flatMap((st) => st.rewards.slice(0, s.boutique[st.id]));

// Plain comparisons: hundreds of thousands of expect() calls would take most of the time.
function must(ok: boolean, rule: string, note: string): void {
  if (!ok) throw Error(`${note}: ${rule}`);
}

function losesNothing(after: CgSave, copy: CgSave, note: string): void {
  must(after.unlockedStage >= copy.unlockedStage, 'stages never go backwards', note);
  const stars = Object.entries(copy.stageStars);
  must(
    stars.every(([stage, n]) => (after.stageStars[stage] ?? 0) >= n),
    'stage stars never go backwards',
    note,
  );
  must(worth(after) >= worth(copy), 'stars and spent stars are at least what one copy had', note);
  must(after.totalStarsEarned >= copy.totalStarsEarned, 'lifetime stars never go backwards', note);
}

function inventsNothing(after: CgSave, note: string): void {
  must(after.stars >= 0 && worth(after) <= world.earned, 'stars and spent stars were really earned', note);
  must(after.totalStarsEarned <= world.earned, 'lifetime stars were really earned', note);
  const bought = [...world.tiers].map((tier) => tier.split(':')[1] ?? '');
  for (const id of BOOSTERS) {
    const [least, most] = [count(owned(after), id) - world.used[id], count(bought, id) + world.gifts[id]];
    must(after.bonus[id] >= Math.max(0, least), `each upgrade gives its ${id}`, note);
    must(after.bonus[id] <= most, `no more ${id} than were given`, note);
  }
}

/** Everything works again: both devices agree, and in a calm history nothing at all is missing. */
async function settle(calm: boolean, note: string): Promise<void> {
  Object.assign(world, { readFails: false, writeFails: false, full: [] });
  for (const d of [...devices, ...devices]) await reload(d, false, note);
  const [a, b] = devices.map((d) => d.play);
  expect(a, `${note}: both devices agree`).toEqual(b);
  if (!a || !calm) return;
  must(worth(a) === world.earned, `${worth(a)} of ${world.earned} stars are there`, note);
  for (const id of BOOSTERS)
    must(a.bonus[id] >= world.gifts[id] + count(owned(a), id) - world.used[id], `no ${id} is missing`, note);
}

const build = (tabs: boolean): Promise<void> =>
  buildDevices((after, copies, note) => {
    for (const copy of copies) losesNothing(after, copy, note);
    inventsNothing(after, note);
  }, tabs);
afterAll(() => vi.unstubAllGlobals());

it(`loses and invents nothing in ${SEEDS} random histories of two devices and one portal`, async () => {
  await build(false);
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    startOver();
    const [roll, rough] = [dice(seed), seed % 2 === 0];
    for (let i = 0; i < STEPS; i += 1) await happen(roll, rough, `seed ${seed}, step ${i}`);
    await settle(!rough, `seed ${seed}, end`);
  }
}, 120_000);

it(`loses and invents nothing in ${SEEDS} random histories of two tabs of one browser`, async () => {
  await build(true);
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    startOver(seed % 2 === 0);
    const roll = dice(seed);
    for (let i = 0; i < STEPS; i += 1) await happen(roll, false, `tabs ${seed}, step ${i}`);
    await settle(true, `tabs ${seed}, end`);
  }
}, 120_000);
