import {
  AdMob,
  AdmobConsentStatus,
  InterstitialAdPluginEvents as Interstitial,
  MaxAdContentRating,
  RewardAdPluginEvents as Reward,
} from '@capacitor-community/admob';
import type { AdMobInitializationOptions, AdOptions } from '@capacitor-community/admob';
import type { PluginListenerHandle } from '@capacitor/core';
import { Capacitor } from '@capacitor/core';
import { runAd } from './ad-request';
import { askAgeGroup } from './age-check';
import type { AgeGroup } from './age-check';
import { readLocal, writeLocal } from './sdk';
import type { AdCall, AdHooks, AdOutcome } from './ad-request';

export type MobileAdKind = 'midgame' | 'rewarded';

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

let age: AgeGroup = 'unknown';

/**
 * The game is rated 4+, so everybody gets only ads made for everyone. A child under 13 never gets here: no ads at all.
 * On Google Play the game is for 13 and up, and many countries count 13 to 17 as children. Google's families rules then want
 * no personalized ads for anybody whose age is unknown, so there every request is marked as being for a child.
 */
function adRules(): AdMobInitializationOptions {
  const rules = {
    initializeForTesting: import.meta.env.VITE_ADMOB_TESTING !== '0',
    maxAdContentRating: MaxAdContentRating.General,
  };
  if (!isIos()) return { ...rules, tagForChildDirectedTreatment: true };
  return age === 'teen' ? { ...rules, tagForUnderAgeOfConsent: true } : rules;
}

/** Loaded but not shown, because it came too late for that break. The next break uses it. */
let spareInterstitial = false;
let privacyRequired = false;
let initialized = false;
let busy = false;
export const hasPrivacyOptions = (): boolean => privacyRequired;
export const adsReady = (): boolean => ready;

const requiresOptions = (status: string): boolean => status === 'REQUIRED';
async function checkConsent(options: boolean): Promise<boolean> {
  let info = await AdMob.requestConsentInfo({ tagForUnderAgeOfConsent: age === 'teen' });
  privacyRequired = requiresOptions(info.privacyOptionsRequirementStatus);
  if (!options && info.isConsentFormAvailable === true && info.status === AdmobConsentStatus.REQUIRED) {
    info = await AdMob.showConsentForm();
    privacyRequired = requiresOptions(info.privacyOptionsRequirementStatus);
  }

  return info.canRequestAds;
}
async function changeChoice(): Promise<void> {
  // An ad loaded under the old answer must not be shown under the new one.
  spareInterstitial = false;
  await AdMob.showPrivacyOptionsForm();
}
async function firstQuestions(): Promise<void> {
  age = await askAgeGroup();
  if (age !== 'child' && age !== 'teen') await requestIosTracking();
}
async function consentFlow(options: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform() || busy) return;
  busy = true;
  ready = false;
  try {
    await (options ? changeChoice() : firstQuestions());
    if (age === 'child') return;
    const allowed = await checkConsent(options);
    if (!allowed) return;
    if (!initialized) await AdMob.initialize(adRules());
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

/** An ad that could not be loaded, for whatever reason, was never the player's choice. That includes a lost network. */
function failure(error: unknown, loaded: boolean): AdOutcome {
  if (!loaded) return 'unavailable';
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

type Session = {
  closed: boolean;
  loaded: boolean;
  handles: PluginListenerHandle[];
  call: AdCall;
  /** False when we stopped waiting, or the player has moved on: then the ad must not go on screen. */
  welcome: () => boolean;
};
const isOpen = (session: Session): boolean => !session.closed;
async function register(session: Session, pending: Promise<PluginListenerHandle>): Promise<void> {
  const handle = await pending;
  if (session.closed) await handle.remove();
  else session.handles.push(handle);
}

async function presentReward(options: AdOptions, session: Session): Promise<void> {
  const { started, end } = session.call;
  await AdMob.prepareRewardVideoAd(options);
  session.loaded = true;
  if (!session.welcome()) {
    end('disabled');
    return;
  }
  let earned = false;
  const on = [
    AdMob.addListener(Reward.Showed, started),
    AdMob.addListener(Reward.Rewarded, () => {
      earned = true;
    }),
    AdMob.addListener(Reward.Dismissed, () => end(earned ? 'finished' : 'cancelled')),
    AdMob.addListener(Reward.FailedToShow, () => end('error')),
  ];
  await Promise.all(on.map((pending) => register(session, pending)));
  if (isOpen(session)) await AdMob.showRewardVideoAd();
}

async function presentInterstitial(options: AdOptions, session: Session): Promise<void> {
  const { started, end } = session.call;
  if (!spareInterstitial) await AdMob.prepareInterstitial(options);
  spareInterstitial = true;
  session.loaded = true;
  if (!session.welcome()) {
    end('disabled');
    return;
  }
  const on = [
    AdMob.addListener(Interstitial.Showed, started),
    AdMob.addListener(Interstitial.Dismissed, () => end('finished')),
    AdMob.addListener(Interstitial.FailedToShow, () => end('error')),
  ];
  await Promise.all(on.map((pending) => register(session, pending)));
  if (!isOpen(session)) return;
  spareInterstitial = false;
  await AdMob.showInterstitial();
}

/** The game counts the wait between ads while it runs. This keeps it when the app is closed and opened again. */
const LAST_AD_KEY = 'glam_sort_last_ad';
function tooSoon(kind: MobileAdKind): boolean {
  const ago = Date.now() - Number(readLocal(LAST_AD_KEY) ?? 0);
  return kind === 'midgame' && ago >= 0 && ago < 150_000;
}

export async function showMobileAd(
  kind: MobileAdKind,
  onState: AdHooks['onState'],
  more: Omit<AdHooks, 'onState'> = {},
): Promise<AdOutcome> {
  if (!ready || busy || tooSoon(kind)) return 'disabled';
  busy = true;
  const options = { adId: unitId(kind), isTesting: import.meta.env.VITE_ADMOB_TESTING !== '0' };
  const present = kind === 'rewarded' ? presentReward : presentInterstitial;
  try {
    const stamped = (playing: boolean): void => {
      writeLocal(LAST_AD_KEY, String(Date.now()));
      onState(playing);
    };
    return await runAd({ ...more, onState: stamped }, (call) => {
      const end = (out: AdOutcome): void => {
        session.closed = true;
        for (const h of session.handles.splice(0)) void h.remove().catch(() => undefined);
        call.end(out);
      };
      const session: Session = {
        closed: false,
        loaded: false,
        handles: [],
        call: { ...call, end },
        welcome: () => call.waiting() && !document.hidden && more.stillGood?.() !== false,
      };
      void present(options, session).catch((err: unknown) => end(failure(err, session.loaded)));
    });
  } finally {
    busy = false;
  }
}
