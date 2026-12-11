import { afterEach, vi, it, expect } from 'vitest';
import type { CgAdCallbacks } from '../../src/env';
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});
it('keeps a timed out SDK unavailable even if init completes late', async () => {
  vi.useFakeTimers();
  const loadingStart = vi.fn();
  const init = () => new Promise<void>((resolve) => setTimeout(resolve, 4000));
  vi.stubGlobal('window', { CrazyGames: { SDK: { init, game: { loadingStart } } }, setTimeout, clearTimeout });
  const sdk = await import('../../src/platform/sdk');
  const pending = sdk.initSdk(vi.fn(), vi.fn());
  await vi.advanceTimersByTimeAsync(4500);
  await pending;
  expect(loadingStart).not.toHaveBeenCalled();
  expect(sdk.sdkLog()).not.toContain('init');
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
  callbacks[0]?.adFinished?.();
  callbacks[0]?.adError?.(Error('late'));
  expect(await pending).toBe('finished');
  expect(state.mock.calls).toEqual([[true], [false]]);
});
