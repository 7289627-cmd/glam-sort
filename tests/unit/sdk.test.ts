import { afterEach, vi, it, expect } from 'vitest';
import type { CgAdCallbacks } from '../../src/env';
import type * as Sdk from '../../src/platform/sdk';
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});
it('opens without a slow SDK, then uses it when init completes late', async () => {
  vi.useFakeTimers();
  const [loadingStart, gameplayStart, onLate] = [vi.fn(), vi.fn(), vi.fn()];
  const init = () => new Promise<void>((resolve) => setTimeout(resolve, 4000));
  vi.stubGlobal('window', {
    CrazyGames: { SDK: { init, game: { loadingStart, gameplayStart } } },
    setTimeout,
    clearTimeout,
  });
  const sdk = await import('../../src/platform/sdk');
  const pending = sdk.initSdk(vi.fn(), vi.fn(), onLate);
  await vi.advanceTimersByTimeAsync(3000);
  await pending;
  sdk.loadingStop();
  sdk.setLive(true);
  expect(onLate).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1500);
  expect(onLate).toHaveBeenCalledOnce();
  expect(gameplayStart, 'the portal hears that play is running').toHaveBeenCalledOnce();
  expect(loadingStart, 'loading was over long ago').not.toHaveBeenCalled();
});
it('stays standalone where the SDK is disabled', async () => {
  const [getItem, onLate] = [vi.fn(), vi.fn()];
  const SDK = { init: () => Promise.resolve(), environment: 'uninitialized', data: { getItem } };
  SDK.init = () => {
    SDK.environment = 'disabled';
    return Promise.resolve();
  };
  vi.stubGlobal('window', { CrazyGames: { SDK }, setTimeout, clearTimeout });
  const sdk = await import('../../src/platform/sdk');
  await sdk.initSdk(vi.fn(), vi.fn(), onLate);
  expect(sdk.readPortal('k')).toBeUndefined();
  expect(getItem).not.toHaveBeenCalled();
});
it('rejects concurrent requests and ignores duplicate callbacks', async () => {
  vi.stubEnv('VITE_ADS', 'on');
  const callbacks: CgAdCallbacks[] = [];
  const requestAd = (_: string, cb: CgAdCallbacks) => callbacks.push(cb);
  vi.stubGlobal('window', {
    CrazyGames: { SDK: { init: () => Promise.resolve(), ad: { requestAd } } },
    setTimeout,
    clearTimeout,
  });
  const sdk = await import('../../src/platform/sdk');
  await sdk.initSdk(vi.fn(), vi.fn());
  const state = vi.fn();
  const pending = sdk.requestAd('rewarded', state);
  expect(await sdk.requestAd('midgame', state)).toBe('disabled');
  expect(state, 'nothing freezes before the ad starts').not.toHaveBeenCalled();
  callbacks[0]?.adStarted?.();
  expect(state.mock.calls).toEqual([[true]]);
  callbacks[0]?.adFinished?.();
  callbacks[0]?.adError?.(Error('late'));
  expect(await pending).toBe('finished');
  expect(state.mock.calls).toEqual([[true], [false]]);
});

async function adPortal(): Promise<{ sdk: typeof Sdk; callbacks: CgAdCallbacks[] }> {
  vi.useFakeTimers();
  vi.stubEnv('VITE_ADS', 'on');
  const callbacks: CgAdCallbacks[] = [];
  const requestAd = (_: string, cb: CgAdCallbacks) => callbacks.push(cb);
  const SDK = { init: () => Promise.resolve(), ad: { requestAd } };
  vi.stubGlobal('window', { CrazyGames: { SDK }, setTimeout, clearTimeout });
  const sdk = await import('../../src/platform/sdk');
  await sdk.initSdk(vi.fn(), vi.fn());
  return { sdk, callbacks };
}
it('gives up after 10 seconds on an ad that never starts, without freezing the game', async () => {
  const { sdk, callbacks } = await adPortal();
  const [state, done, onLateFinish] = [vi.fn(), vi.fn(), vi.fn()];
  void sdk.requestAd('rewarded', state, { onLateFinish }).then(done);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(done).toHaveBeenCalledWith('unavailable');
  expect(state).not.toHaveBeenCalled();
  callbacks[0]?.adStarted?.();
  expect(state.mock.calls, 'an ad that comes later still freezes and mutes').toEqual([[true]]);
  callbacks[0]?.adFinished?.();
  expect(state.mock.calls).toEqual([[true], [false]]);
  expect(onLateFinish).toHaveBeenCalledOnce();
});
it('lets a started ad run long, and frees the game if its end never comes', async () => {
  const { sdk, callbacks } = await adPortal();
  const [state, done] = [vi.fn(), vi.fn()];
  void sdk.requestAd('midgame', state).then(done);
  await vi.advanceTimersByTimeAsync(9000);
  callbacks[0]?.adStarted?.();
  await vi.advanceTimersByTimeAsync(30_000);
  sdk.tapDuringAd();
  await vi.advanceTimersByTimeAsync(600_000);
  expect(done).not.toHaveBeenCalled();
  expect(state.mock.calls).toEqual([[true]]);
  sdk.tapDuringAd();
  await vi.advanceTimersByTimeAsync(0);
  expect(done).toHaveBeenCalledWith('error');
  expect(state.mock.calls).toEqual([[true], [false]]);
});
