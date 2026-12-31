import { expect, it, vi } from 'vitest';
import type { RewardAd } from '../../src/ad-reward';
import { pressBooster } from '../../src/press-booster';

const mock = vi.hoisted(() => ({ askReward: vi.fn<(ad: RewardAd) => void>() }));
vi.mock('../../src/ad-reward', () => mock);
vi.mock('../../src/platform/sdk', () => ({ canRewarded: () => true }));
vi.mock('../../src/view/no-use', () => ({ sayNoneLeft: vi.fn(), sayNoUse: vi.fn() }));

it('an ad for a power-up is only welcome on the board it was asked for', () => {
  let board = 'journey:10:4';
  const [spend, send] = [vi.fn(), vi.fn()];
  const press = { id: 'magnet', works: () => true, byKey: false, board: () => board, spend, send } as const;
  pressBooster({ ...press, left: 1 });
  expect(spend).toHaveBeenCalledOnce();
  expect(mock.askReward).not.toHaveBeenCalled();
  pressBooster({ ...press, left: 0 });
  const still = (): boolean | undefined => mock.askReward.mock.calls[0]?.[0].still();
  expect(still()).toBe(true);
  board = 'journey:10:5';
  expect(still(), 'started again while the ad was loading').toBe(false);
});
