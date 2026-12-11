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
    api: {
      requestConsentInfo: vi.fn().mockResolvedValue(consent),
      showConsentForm: vi.fn().mockResolvedValue(consent),
      showPrivacyOptionsForm: vi.fn(),
      initialize: vi.fn(),
      prepareRewardVideoAd: vi.fn(),
      showRewardVideoAd: vi.fn(),
      prepareInterstitial: vi.fn(),
      showInterstitial: vi.fn(),
      addListener: (key: string, listener: () => void) => {
        listeners.set(key, listener);
        return Promise.resolve({ remove: () => Promise.resolve(listeners.delete(key)) });
      },
    },
  };
});
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android' } }));
vi.mock('@capacitor-community/admob', () => ({
  AdMob: mock.api,
  AdmobConsentStatus: { REQUIRED: 'REQUIRED' },
  RewardAdPluginEvents: { Rewarded: 'earned', Dismissed: 'close', FailedToShow: 'fail' },
  InterstitialAdPluginEvents: { Dismissed: 'close', FailedToShow: 'fail' },
}));
beforeEach(() => {
  vi.stubGlobal('window', globalThis);
  vi.clearAllMocks();
});
afterEach(() => {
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
    if (event === 'earned') mock.listeners.get('earned')?.();
    expect(state.mock.calls).toEqual([[true]]);
    mock.listeners.get(event === 'fail' ? 'fail' : 'close')?.();
    const outcome = await pending;
    const expected = event === 'close' ? 'cancelled' : 'finished';
    expect(outcome).toBe(event === 'fail' ? 'error' : expected);
    expect(state.mock.calls).toEqual([[true], [false]]);
    expect(mock.listeners.size).toBe(0);
  },
);
it('separates a cancelled show from unavailable inventory and unknown failures', async () => {
  await initMobileAds();
  mock.api.showRewardVideoAd.mockRejectedValueOnce({ code: 'REWARDED_AD_CANCELLED' });
  expect(await showMobileAd('rewarded', vi.fn())).toBe('cancelled');
  mock.api.prepareRewardVideoAd.mockRejectedValueOnce({ message: 'No fill' });
  expect(await showMobileAd('rewarded', vi.fn())).toBe('unavailable');
  mock.api.prepareRewardVideoAd.mockRejectedValueOnce(Error('unknown'));
  expect(await showMobileAd('rewarded', vi.fn())).toBe('error');
});
