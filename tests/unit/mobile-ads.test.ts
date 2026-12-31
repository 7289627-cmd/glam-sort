import { beforeEach, afterEach, vi, it, expect } from 'vitest';
import {
  initMobileAds,
  adsReady,
  showMobileAd,
  hasPrivacyOptions,
  showPrivacyOptions,
} from '../../src/platform/mobile-ads';
const mock = vi.hoisted(() => {
  const listeners = new Map<string, () => void>();
  const consent = { canRequestAds: true, privacyOptionsRequirementStatus: 'REQUIRED' };
  return {
    listeners,
    consent,
    phone: { platform: 'android' },
    ask: vi.fn(() => Promise.resolve({ group: 'unknown' })),
    api: {
      requestConsentInfo: vi.fn().mockResolvedValue(consent),
      showConsentForm: vi.fn().mockResolvedValue(consent),
      showPrivacyOptionsForm: vi.fn(),
      initialize: vi.fn(),
      prepareRewardVideoAd: vi.fn(),
      showRewardVideoAd: vi.fn(),
      prepareInterstitial: vi.fn(),
      showInterstitial: vi.fn(),
      trackingAuthorizationStatus: vi.fn().mockResolvedValue({ status: 'denied' }),
      addListener: (key: string, listener: () => void) => {
        listeners.set(key, listener);
        return Promise.resolve({ remove: () => Promise.resolve(listeners.delete(key)) });
      },
    },
  };
});
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => mock.phone.platform },
  registerPlugin: () => ({ ask: mock.ask }),
}));
vi.mock('@capacitor-community/admob', () => ({
  AdMob: mock.api,
  AdmobConsentStatus: { REQUIRED: 'REQUIRED' },
  MaxAdContentRating: { General: 'General' },
  RewardAdPluginEvents: { Showed: 'show', Rewarded: 'earned', Dismissed: 'close', FailedToShow: 'fail' },
  InterstitialAdPluginEvents: { Showed: 'show', Dismissed: 'close', FailedToShow: 'fail' },
}));
const fire = (event: string): void => mock.listeners.get(event)?.();
beforeEach(() => {
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('document', { hidden: false });
  vi.clearAllMocks();
  mock.phone.platform = 'android';
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it('gates initialization on the consent form and rechecks withdrawal', async () => {
  mock.api.requestConsentInfo.mockResolvedValueOnce({
    ...mock.consent,
    status: 'REQUIRED',
    isConsentFormAvailable: true,
  });
  mock.api.showConsentForm.mockResolvedValueOnce({ ...mock.consent, canRequestAds: false });
  await initMobileAds();
  expect(mock.api.initialize).not.toHaveBeenCalled();
  expect(adsReady()).toBe(false);
  expect(hasPrivacyOptions()).toBe(true);
  await initMobileAds();
  expect(adsReady()).toBe(true);
  mock.api.requestConsentInfo.mockResolvedValueOnce({ ...mock.consent, canRequestAds: false });
  await showPrivacyOptions();
  expect(mock.api.showPrivacyOptionsForm).toHaveBeenCalledOnce();
  expect(await showMobileAd('rewarded', vi.fn())).toBe('disabled');
  expect(mock.api.prepareRewardVideoAd).not.toHaveBeenCalled();
});
it.each(['earned', 'close', 'fail', 'midgame'])(
  'waits for terminal native event %s and removes listeners',
  async (event) => {
    await initMobileAds();
    const state = vi.fn();
    const pending = showMobileAd(event === 'midgame' ? 'midgame' : 'rewarded', state);
    await vi.waitFor(() => expect(mock.listeners.has('close')).toBe(true));
    if (event === 'earned') fire('earned');
    expect(state, 'nothing freezes before the ad is on screen').not.toHaveBeenCalled();
    fire('show');
    expect(state.mock.calls).toEqual([[true]]);
    fire(event === 'fail' ? 'fail' : 'close');
    const outcome = await pending;
    const expected = event === 'close' ? 'cancelled' : 'finished';
    expect(outcome).toBe(event === 'fail' ? 'error' : expected);
    expect(state.mock.calls).toEqual([[true], [false]]);
    expect(mock.listeners.size).toBe(0);
  },
);
it('separates a cancelled show from an ad that could not be loaded and one that failed to show', async () => {
  await initMobileAds();
  mock.api.showRewardVideoAd.mockRejectedValueOnce({ code: 'REWARDED_AD_CANCELLED' });
  expect(await showMobileAd('rewarded', vi.fn())).toBe('cancelled');
  for (const error of [
    { message: 'No fill' },
    { message: 'Network error', code: '2' },
    { message: 'The request was cancelled', code: '-999' },
    Error('unknown'),
  ]) {
    mock.api.prepareRewardVideoAd.mockRejectedValueOnce(error);
    expect(await showMobileAd('rewarded', vi.fn())).toBe('unavailable');
  }
  mock.api.showRewardVideoAd.mockRejectedValueOnce(Error('unknown'));
  expect(await showMobileAd('rewarded', vi.fn())).toBe('error');
});
it.each(['rewarded', 'midgame'] as const)(
  'stops waiting after 10 seconds for a %s ad that will not load',
  async (kind) => {
    await initMobileAds();
    vi.useFakeTimers();
    const [state, done] = [vi.fn(), vi.fn()];
    let load: () => void = () => undefined;
    const slow = (): Promise<void> => new Promise((resolve) => (load = resolve));
    mock.api.prepareRewardVideoAd.mockImplementationOnce(slow);
    mock.api.prepareInterstitial.mockImplementationOnce(slow);
    void showMobileAd(kind, state).then(done);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(done).toHaveBeenCalledWith('unavailable');
    load();
    await vi.advanceTimersByTimeAsync(100);
    expect(mock.api.showRewardVideoAd).not.toHaveBeenCalled();
    expect(mock.api.showInterstitial, 'it must not cut into play later').not.toHaveBeenCalled();
    expect(state).not.toHaveBeenCalled();
    mock.api.prepareRewardVideoAd.mockReset();
    mock.api.prepareInterstitial.mockReset();
  },
);
it('keeps an interstitial that loaded too late and shows it at the next break', async () => {
  await initMobileAds();
  mock.listeners.clear();
  const first = showMobileAd('midgame', vi.fn(), { stillGood: () => true });
  await vi.waitFor(() => expect(mock.api.showInterstitial).toHaveBeenCalledOnce());
  fire('close');
  expect(await first).toBe('finished');
  mock.api.prepareInterstitial.mockClear();
  mock.api.showInterstitial.mockClear();
  expect(await showMobileAd('midgame', vi.fn(), { stillGood: () => false }), 'the player is already playing').toBe(
    'disabled',
  );
  expect(mock.api.showInterstitial).not.toHaveBeenCalled();
  const next = showMobileAd('midgame', vi.fn(), { stillGood: () => true });
  await vi.waitFor(() => expect(mock.api.showInterstitial).toHaveBeenCalledOnce());
  fire('close');
  expect(await next).toBe('finished');
  expect(mock.api.prepareInterstitial, 'loaded once for both').toHaveBeenCalledOnce();
});
it('does not open an ad while the player is in another app', async () => {
  await initMobileAds();
  vi.stubGlobal('document', { hidden: true });
  expect(await showMobileAd('rewarded', vi.fn(), { stillGood: () => true })).toBe('disabled');
  expect(mock.api.showRewardVideoAd).not.toHaveBeenCalled();
});
it('throws away a loaded ad when the player opens Privacy Options', async () => {
  await initMobileAds();
  mock.listeners.clear();
  expect(await showMobileAd('midgame', vi.fn(), { stillGood: () => false })).toBe('disabled');
  expect(mock.api.prepareInterstitial).toHaveBeenCalledOnce();
  await showPrivacyOptions();
  const next = showMobileAd('midgame', vi.fn(), { stillGood: () => true });
  await vi.waitFor(() => expect(mock.api.showInterstitial).toHaveBeenCalledOnce());
  fire('close');
  expect(await next).toBe('finished');
  expect(mock.api.prepareInterstitial, 'a new one under the new answer').toHaveBeenCalledTimes(2);
});
it('remembers the last ad when the app is closed and opened again', async () => {
  const kept = new Map<string, string>();
  const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) };
  vi.stubGlobal('localStorage', storage);
  await initMobileAds();
  vi.useFakeTimers();
  const reward = showMobileAd('rewarded', vi.fn());
  await vi.advanceTimersByTimeAsync(0);
  fire('show');
  await vi.advanceTimersByTimeAsync(30_000);
  fire('close');
  await reward;
  await vi.advanceTimersByTimeAsync(149_000);
  expect(await showMobileAd('midgame', vi.fn())).toBe('disabled');
  await vi.advanceTimersByTimeAsync(1000);
  const next = showMobileAd('midgame', vi.fn());
  await vi.advanceTimersByTimeAsync(0);
  fire('close');
  expect(await next).toBe('finished');
});
it.each([
  ['ios', 'teen', { tagForUnderAgeOfConsent: true }, true],
  ['ios', 'adult', {}, false],
  ['ios', 'unknown', {}, false],
  ['android', 'teen', { tagForChildDirectedTreatment: true }, true],
  ['android', 'adult', { tagForChildDirectedTreatment: true }, false],
  ['android', 'unknown', { tagForChildDirectedTreatment: true }, false],
])('on %s limits ads to the ones for everyone, and marks a %s as the rules want', async (os, group, mark, underAge) => {
  vi.resetModules();
  mock.phone.platform = os;
  const fresh = await import('../../src/platform/mobile-ads');
  mock.ask.mockResolvedValueOnce({ group });
  await fresh.initMobileAds();
  expect(mock.api.requestConsentInfo).toHaveBeenCalledWith({ tagForUnderAgeOfConsent: underAge });
  expect(mock.api.initialize).toHaveBeenCalledWith({
    initializeForTesting: true,
    maxAdContentRating: 'General',
    ...mark,
  });
  expect(fresh.adsReady()).toBe(true);
});
it('shows a child under 13 no ads, and asks nothing about them', async () => {
  vi.resetModules();
  const fresh = await import('../../src/platform/mobile-ads');
  mock.ask.mockResolvedValueOnce({ group: 'child' });
  await fresh.initMobileAds();
  expect(fresh.adsReady()).toBe(false);
  expect(fresh.hasPrivacyOptions()).toBe(false);
  expect(await fresh.showMobileAd('rewarded', vi.fn())).toBe('disabled');
  expect(mock.api.requestConsentInfo).not.toHaveBeenCalled();
  expect(mock.api.initialize).not.toHaveBeenCalled();
  expect(mock.api.prepareRewardVideoAd).not.toHaveBeenCalled();
});
it('counts a player as under 18 when the phone cannot say anything about the age', async () => {
  vi.resetModules();
  mock.phone.platform = 'ios';
  const fresh = await import('../../src/platform/mobile-ads');
  mock.ask.mockRejectedValueOnce(Error('not available'));
  await fresh.initMobileAds();
  expect(mock.api.trackingAuthorizationStatus, 'no tracking question').not.toHaveBeenCalled();
  expect(mock.api.requestConsentInfo).toHaveBeenCalledWith({ tagForUnderAgeOfConsent: true });
  expect(mock.api.initialize).toHaveBeenCalledWith(expect.objectContaining({ tagForUnderAgeOfConsent: true }));
  expect(fresh.adsReady()).toBe(true);
});
