import { askReward } from './ad-reward';
import type { RewardAd } from './ad-reward';
import type { BoosterId } from './core/types';
import { canRewarded } from './platform/sdk';
import { sayNoneLeft, sayNoUse } from './view/no-use';

type Press = Readonly<{
  id: BoosterId;
  left: number;
  /** Would it change anything on the board right now? */
  works: () => boolean;
  /** A key may use a booster but never start an ad. Only the button may. */
  byKey: boolean;
  spend: () => void;
  send: RewardAd['send'];
  freeIfNone?: boolean;
}>;

/** One press of Undo, Magnet or Shuffle, in both editions. */
export function pressBooster({ id, left, works, byKey, spend, ...ad }: Press): void {
  if (!works()) sayNoUse(id);
  else if (left > 0) spend();
  else if (!byKey && canRewarded()) void askReward({ ...ad, prize: { type: 'booster', id, free: true }, still: works });
  else sayNoneLeft(id);
}
