export type AdOutcome = 'finished' | 'error' | 'disabled' | 'cancelled' | 'unavailable';
export type AdHooks = Readonly<{
  /** True once the ad is on screen, false once it is gone. Not called at all for an ad that never starts. */
  onState: (playing: boolean) => void;
  /** An ad that started after we had stopped waiting was still watched to its end. */
  onLateFinish?: () => void;
  /** Asked right before a phone ad goes on screen: is this still a good moment? */
  stillGood?: () => boolean;
}>;
export type AdCall = Readonly<{
  started: () => void;
  end: (out: AdOutcome) => void;
  waiting: () => boolean;
}>;

const START_MS = 10_000;
const LOST_END_MS = 60_000;
let onScreen: { since: number; end: AdCall['end'] } | null = null;

/** Gives up on an ad that does not start in time. Once it has started it may take as long as it needs. */
export function runAd(hooks: AdHooks, ask: (call: AdCall) => void): Promise<AdOutcome> {
  return new Promise((resolve) => {
    let step: 'waiting' | 'gaveUp' | 'playing' | 'over' = 'waiting';
    let late = false;
    const timer = window.setTimeout(() => {
      step = 'gaveUp';
      late = true;
      resolve('unavailable');
    }, START_MS);
    const end = (out: AdOutcome): void => {
      if (step === 'over') return;
      window.clearTimeout(timer);
      const wasPlaying = step === 'playing';
      step = 'over';
      if (wasPlaying) {
        onScreen = null;
        hooks.onState(false);
      }
      if (late && out === 'finished') hooks.onLateFinish?.();
      resolve(out);
    };
    const started = (): void => {
      if (step === 'over' || step === 'playing') return;
      window.clearTimeout(timer);
      step = 'playing';
      onScreen = { since: performance.now(), end };
      hooks.onState(true);
    };
    ask({ started, end, waiting: () => step === 'waiting' });
  });
}

/** Ads cover the game. A tap that reaches it a minute in means the ad left without saying so. */
export function tapDuringAd(): void {
  if (onScreen && performance.now() - onScreen.since > LOST_END_MS) onScreen.end('error');
}
