import {
  AdMob,
  AdmobConsentStatus,
  InterstitialAdPluginEvents as Interstitial,
  RewardAdPluginEvents as Reward,
} from '@capacitor-community/admob';
import type { PluginListenerHandle } from '@capacitor/core';
import { Capacitor } from '@capacitor/core';

export type MobileAdKind = 'midgame' | 'rewarded';
export type MobileAdOutcome = 'finished' | 'error' | 'disabled' | 'cancelled' | 'unavailable';

const TEST_IDS = {
  android: {
    midgame: 'ca-app-pub-3940256099942544/1033173712',
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
  },
  ios: {
    midgame: 'ca-app-pub-3940256099942544/4411468910',
    rewarded: 'ca-app-pub-3940256099942544/1712485313',
  },
} as const;

let ready = false;

function isIos(): boolean {
  return Capacitor.getPlatform() === 'ios';
}

function unitId(kind: MobileAdKind): string {
  const env = import.meta.env;
  if (isIos()) {
    const v = kind === 'rewarded' ? env.VITE_ADMOB_REWARDED_IOS : env.VITE_ADMOB_INTERSTITIAL_IOS;
    return v !== undefined && v !== '' ? v : TEST_IDS.ios[kind];
  }
  const v = kind === 'rewarded' ? env.VITE_ADMOB_REWARDED_ANDROID : env.VITE_ADMOB_INTERSTITIAL_ANDROID;
  return v !== undefined && v !== '' ? v : TEST_IDS.android[kind];
}

async function requestIosTracking(): Promise<void> {
  if (!isIos()) return;
  try {
    const cur = await AdMob.trackingAuthorizationStatus();
    if (cur.status !== 'notDetermined') return;
    do {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    } while (document.visibilityState !== 'visible');
    await AdMob.requestTrackingAuthorization();
  } catch {
    // Non-fatal on older OS or restricted profiles
  }
}

let privacyRequired = false;
let initialized = false;
let busy = false;
export const hasPrivacyOptions = (): boolean => privacyRequired;
export const adsReady = (): boolean => ready;

const requiresOptions = (status: string): boolean => status === 'REQUIRED';
async function checkConsent(options: boolean): Promise<boolean> {
  let info = await AdMob.requestConsentInfo();
  privacyRequired = requiresOptions(info.privacyOptionsRequirementStatus);
  if (!options && info.isConsentFormAvailable === true && info.status === AdmobConsentStatus.REQUIRED) {
    info = await AdMob.showConsentForm();
    privacyRequired = requiresOptions(info.privacyOptionsRequirementStatus);
  }

  return info.canRequestAds;
}
async function consentFlow(options: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform() || busy) return;
  busy = true;
  ready = false;
  try {
    if (options) await AdMob.showPrivacyOptionsForm();
    else await requestIosTracking();
    const allowed = await checkConsent(options);
    if (!allowed) return;
    if (!initialized) await AdMob.initialize({ initializeForTesting: import.meta.env.VITE_ADMOB_TESTING !== '0' });
    initialized = true;
    ready = true;
  } catch {
    ready = false;
  } finally {
    busy = false;
  }
}
export const initMobileAds = (): Promise<void> => consentFlow(false);
export const showPrivacyOptions = (): Promise<void> => consentFlow(true);

function failure(error: unknown): MobileAdOutcome {
  const record = typeof error === 'object' && error !== null ? error : {};
  const code = 'code' in record ? String(record.code) : '';
  const message = 'message' in record ? String(record.message) : String(error);
  if (/cancel|dismiss/i.test(code + message)) return 'cancelled';
  if (
    /no[ _-]?fill|no ad to show|no inventory|no ad(s)? (available|to show)|unavailable|ad not loaded/i.test(
      code + message,
    )
  )
    return 'unavailable';
  return 'error';
}

type Session = { closed: boolean; handles: PluginListenerHandle[]; end: (result: MobileAdOutcome) => void };
const isOpen = (session: Session): boolean => !session.closed;
async function register(session: Session, pending: Promise<PluginListenerHandle>): Promise<void> {
  const handle = await pending;
  if (session.closed) await handle.remove();
  else session.handles.push(handle);
}

async function present(kind: MobileAdKind, session: Session): Promise<void> {
  const options = { adId: unitId(kind), isTesting: import.meta.env.VITE_ADMOB_TESTING !== '0' };
  const { end } = session;
  if (kind === 'rewarded') {
    await AdMob.prepareRewardVideoAd(options);
    if (session.closed) return;
    let earned = false;
    await Promise.all([
      register(
        session,
        AdMob.addListener(Reward.Rewarded, () => {
          earned = true;
        }),
      ),
      register(
        session,
        AdMob.addListener(Reward.Dismissed, () => end(earned ? 'finished' : 'cancelled')),
      ),
      register(
        session,
        AdMob.addListener(Reward.FailedToShow, () => end('error')),
      ),
    ]);
    if (isOpen(session)) await AdMob.showRewardVideoAd();
  } else {
    await AdMob.prepareInterstitial(options);
    if (session.closed) return;
    await Promise.all([
      register(
        session,
        AdMob.addListener(Interstitial.Dismissed, () => end('finished')),
      ),
      register(
        session,
        AdMob.addListener(Interstitial.FailedToShow, () => end('error')),
      ),
    ]);
    if (isOpen(session)) await AdMob.showInterstitial();
  }
}

export async function showMobileAd(kind: MobileAdKind, onState: (playing: boolean) => void): Promise<MobileAdOutcome> {
  if (!ready || busy) return 'disabled';
  busy = true;
  onState(true);
  try {
    return await new Promise<MobileAdOutcome>((resolve) => {
      const session: Session = {
        closed: false,
        handles: [],
        end(result) {
          if (session.closed) return;
          session.closed = true;
          window.clearTimeout(timer);
          for (const h of session.handles) void h.remove().catch(() => undefined);
          resolve(result);
        },
      };
      const timer = window.setTimeout(() => session.end('error'), 180000);
      void present(kind, session).catch((err: unknown) => session.end(failure(err)));
    });
  } finally {
    busy = false;
    onState(false);
  }
}
