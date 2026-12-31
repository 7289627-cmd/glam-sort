import type { BoosterId } from './core/types';
import type { AdOutcome } from './platform/ad-request';
import { requestAd } from './platform/sdk';
import { hideNotice, showNotice } from './view/notice';

type Prize = { readonly type: 'revive' } | { readonly type: 'booster'; readonly id: BoosterId; readonly free: true };
export type RewardAd = Readonly<{
  send: (a: Prize | { readonly type: 'ad'; readonly playing: boolean }) => void;
  prize: Prize;
  /** Is the player still where the prize is of use? */
  still: () => boolean;
  /** Phone edition: when there is no ad to be had the prize is free. The portal forbids this. */
  freeIfNone?: boolean;
}>;
const ON_US = 'No ad right now, so this one is on us.';
const MESSAGE_MS = 6000;
let asking = false;

function noReward(out: AdOutcome, prize: Prize): string {
  if (out === 'cancelled') return 'That ad closed early, so there is no reward.';
  const retry = 'No ad right now. Try again in a moment';
  return prize.type === 'revive' ? `${retry}, or start again for free.` : `${retry}.`;
}

/** WATCH AD in both editions. The game goes on until the ad is on screen. */
export async function askReward(ad: RewardAd): Promise<void> {
  if (asking) return;
  asking = true;
  showNotice('Getting your ad ready…');
  const onState = (playing: boolean): void => {
    hideNotice();
    ad.send({ type: 'ad', playing });
  };
  let given = false;
  const give = (): void => {
    if (!given) ad.send(ad.prize);
    given = true;
  };
  // Someone who starts again while the ad loads no longer waits for it.
  const watch = window.setInterval(() => {
    if (!ad.still()) hideNotice();
  }, 300);
  const out = await requestAd('rewarded', onState, { stillGood: ad.still, onLateFinish: give });
  window.clearInterval(watch);
  asking = false;
  hideNotice();
  if (out === 'finished') {
    give();
    return;
  }
  const free = out === 'unavailable' && ad.freeIfNone === true;
  if (ad.still()) showNotice(free ? ON_US : noReward(out, ad.prize), MESSAGE_MS);
  if (free) give();
}
