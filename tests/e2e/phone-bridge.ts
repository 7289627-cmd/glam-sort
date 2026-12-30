import type { Page } from '@playwright/test';

/** What the pretend phone answers when the game asks AdMob or the phone itself something. */
export type PhoneSetup = Readonly<{
  platform: 'ios' | 'android';
  consent: 'form' | 'fine' | 'refused' | 'offline';
  reward: 'earned' | 'closed' | 'no fill' | 'no network';
  age: 'child' | 'teen' | 'adult' | 'unknown' | 'broken' | 'silent';
}>;
type Listener = (data: unknown) => void;
const METHODS = [
  'trackingAuthorizationStatus',
  'requestTrackingAuthorization',
  'requestConsentInfo',
  'showConsentForm',
  'showPrivacyOptionsForm',
  'initialize',
  'prepareInterstitial',
  'showInterstitial',
  'prepareRewardVideoAd',
  'showRewardVideoAd',
  'showBanner',
] as const;

// Runs inside the page before the game, where the real app has Capacitor's own bridge.
function answerCalls(): void {
  const bridge = window.__BRIDGE__;
  if (!bridge) return;
  const emit = (name: string): void => {
    for (const [event, listener] of [...bridge.listeners.values()]) if (event === name) listener({});
  };
  const info = (asked: boolean): object => ({
    status: bridge.setup.consent === 'form' && !asked ? 'REQUIRED' : 'OBTAINED',
    isConsentFormAvailable: true,
    canRequestAds: bridge.setup.consent !== 'refused',
    privacyOptionsRequirementStatus: bridge.setup.consent === 'fine' ? 'NOT_REQUIRED' : 'REQUIRED',
  });
  // A race with nobody in it never ends: the phone stays silent.
  const noAge = (): object => Promise.race(bridge.setup.age === 'broken' ? [Promise.reject(Error('No answer'))] : []);
  const answers: Record<string, () => object> = {
    ask: () => (/broken|silent/.test(bridge.setup.age) ? noAge() : { group: bridge.setup.age }),
    trackingAuthorizationStatus: () => ({ status: 'notDetermined' }),
    requestConsentInfo: () => (bridge.setup.consent === 'offline' ? Promise.reject(Error('No network')) : info(false)),
    showConsentForm: () => info(true),
    prepareRewardVideoAd: () =>
      bridge.setup.reward.startsWith('no ') ? Promise.reject(Error(bridge.setup.reward)) : {},
    showRewardVideoAd: () => {
      emit('onRewardedVideoAdShowed');
      if (bridge.setup.reward === 'earned') emit('onRewardedVideoAdReward');
      window.setTimeout(emit, 30, 'onRewardedVideoAdDismissed');
      return {};
    },
    showInterstitial: () => {
      emit('interstitialAdShowed');
      window.setTimeout(emit, 30, 'interstitialAdDismissed');
      return {};
    },
  };
  Object.assign(window.Capacitor ?? {}, {
    nativePromise: (_: string, method: string, options: unknown) => {
      bridge.calls.push({ method, options, tilesDrawn: document.querySelectorAll('.cg-tile').length });
      return Promise.resolve(answers[method]?.() ?? {});
    },
    nativeCallback: (_: string, method: string, opts: { eventName: string; callbackId?: string }, cb: Listener) => {
      const id = opts.callbackId ?? `cb${String(Math.random())}`;
      if (method === 'removeListener') bridge.listeners.delete(id);
      else bridge.listeners.set(id, [opts.eventName, cb]);
      return Promise.resolve(id);
    },
  });
}

function plugIn([setup, methods]: readonly [PhoneSetup, readonly string[]]): void {
  window.__BRIDGE__ = { calls: [], setup, listeners: new Map() };
  if (setup.platform === 'android') window.androidBridge = {};
  else window.webkit = { messageHandlers: { bridge: {} } };
  const promises = methods.map((name) => ({ name, rtype: 'promise' }));
  const callbacks = ['addListener', 'removeListener'].map((name) => ({ name, rtype: 'callback' }));
  const adMob = { name: 'AdMob', methods: [...promises, ...callbacks] };
  // The age question is the game's own part of both apps.
  const ageCheck = { name: 'AgeCheck', methods: [{ name: 'ask', rtype: 'promise' }] };
  window.Capacitor = { PluginHeaders: [adMob, ageCheck] };
  const Real = window.AudioContext;
  const made: AudioContext[] = [];
  window.__AUDIO__ = made;
  window.AudioContext = new Proxy(Real, {
    construct: (target) => {
      const ctx = new target();
      made.push(ctx);
      return ctx;
    },
  });
}

export async function openPhone(page: Page, setup: Partial<PhoneSetup> = {}): Promise<void> {
  const full: PhoneSetup = { platform: 'ios', consent: 'form', reward: 'earned', age: 'unknown', ...setup };
  await page.addInitScript(plugIn, [full, METHODS] as const);
  await page.addInitScript(answerCalls);
  await page.goto('/phone/index.html');
  await page.locator('.cg-tile').first().waitFor();
}

export const calls = (page: Page): Promise<readonly string[]> =>
  page.evaluate(() => (window.__BRIDGE__?.calls ?? []).map((c) => c.method));

export const count = async (page: Page, method: string): Promise<number> =>
  (await calls(page)).filter((m) => m === method).length;

/** Free Magnets finish any stage; the player's own taps are covered by the other specs. */
export const clearStage = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const qa = window.__CG_QA__;
    for (let i = 0; i < 40 && qa?.state().modal.kind !== 'clear'; i += 1)
      qa?.dispatch({ type: 'booster', id: 'magnet', free: true });
  });
/** Seven different tiles, so the tray is full. */
export const fillTray = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const qa = window.__CG_QA__;
    for (let i = 0; i < 12 && qa?.state().modal.kind !== 'revive'; i += 1) {
      const s = qa?.state();
      const next = s?.tiles.find(
        (t) =>
          document.querySelector(`[data-tile="${t.uid}"]:enabled`) !== null &&
          s.tray.filter((it) => it.kind === t.kind).length < 2,
      );
      if (next) qa?.dispatch({ type: 'pick', tileUid: next.uid });
    }
  });
