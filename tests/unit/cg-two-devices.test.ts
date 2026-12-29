import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { oneAccount } from '../../src/core/cg-join';
import type { CgSave } from '../../src/core/cg-types';
import { act, buildDevices, devices, reload, startOver } from './cg-world';
import type { Device } from './cg-world';

/*
 * A new player who has the game open on a phone and a PC. Both pages were opened while the CrazyGames save was still
 * empty, and each keeps seeing it like that. So what the phone saves replaces what the PC won.
 */
const won =
  (stage: number) =>
  (s: CgSave): CgSave => ({
    ...s,
    unlockedStage: stage + 1,
    stageStars: Object.fromEntries(Array.from({ length: stage }, (_, i) => [i + 1, 3])),
    stars: stage * 3,
    totalStarsEarned: stage * 3,
  });
const muted = (s: CgSave): CgSave => ({ ...s, muted: true });
const lost = (s: CgSave): CgSave => ({ ...s, bestScore: 700 });
const change = (d: Device, how: (s: CgSave) => CgSave): void =>
  act(d, () => d.sync.keepCgSave(how(d.play)), d.play, 'a move');

async function bothOpen(): Promise<[Device, Device]> {
  const [phone, pc] = devices;
  if (!phone || !pc) throw Error('two devices are needed');
  await reload(phone, false, 'phone');
  await reload(pc, false, 'pc');
  return [phone, pc];
}
/** Both look again, in the order that loses the most, and must end up with the same game. */
async function bothAgain(phone: Device, pc: Device): Promise<CgSave> {
  await reload(pc, false, 'pc again');
  await reload(phone, false, 'phone again');
  expect(phone.play).toEqual(pc.play);
  return pc.play;
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 25, 15) });
  await buildDevices(() => undefined);
  startOver();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each([
  ['a tap on the phone', muted, 0],
  ['a tap on the phone a week later', muted, 7],
  ['a lost stage on the phone', lost, 0],
  ['a lost stage on the phone a week later', lost, 7],
])('%s never takes away what the PC won', async (_, how, days) => {
  const [phone, pc] = await bothOpen();
  change(pc, won(2));
  vi.setSystemTime(Date.now() + days * 86_400_000);
  change(phone, how);
  expect(await bothAgain(phone, pc)).toMatchObject({ unlockedStage: 3, stars: 6, totalStarsEarned: 6 });
});

it.each([
  [2, 1],
  [1, 2],
])('stage %i won on the PC and stage %i on the phone: the further one stays', async (onPc, onPhone) => {
  const [phone, pc] = await bothOpen();
  change(pc, won(onPc));
  change(phone, won(onPhone));
  expect(await bothAgain(phone, pc)).toMatchObject({ unlockedStage: 3, stars: 6, totalStarsEarned: 6 });
});

it('takes two tags for one account only if they were made within a day of each other', () => {
  const at = (hours: number): string => `x${hours}-${(29_000_000 + hours * 60).toString(36)}`;
  expect(oneAccount(at(0), at(0))).toBe(true);
  expect(oneAccount(at(0), at(23))).toBe(true);
  expect(oneAccount(at(23), at(0))).toBe(true);
  expect(oneAccount(at(0), at(25))).toBe(false);
  expect(oneAccount('mine', 'someone else')).toBe(false);
  expect(oneAccount('mine', at(0))).toBe(false);
  expect(oneAccount('', at(0))).toBe(false);
  expect(oneAccount('', '')).toBe(true);
});
