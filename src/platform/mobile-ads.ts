import { AdMob, AdmobConsentStatus } from '@capacitor-community/admob';
import { Capacitor } from '@capacitor/core';

export type MobileAdKind = 'midgame' | 'rewarded';
export type MobileAdOutcome = 'finished' | 'error' | 'disabled';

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
    await new Promise((r) => window.setTimeout(r, 900));
    await AdMob.requestTrackingAuthorization();
  } catch {
    // Non-fatal on older OS or restricted profiles
  }
}

export async function initMobileAds(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await requestIosTracking();
    const consent = await AdMob.requestConsentInfo();
    if (consent.isConsentFormAvailable === true && consent.status === AdmobConsentStatus.REQUIRED) {
      await AdMob.showConsentForm();
    }
    await AdMob.initialize({
      initializeForTesting: import.meta.env.VITE_ADMOB_TESTING !== '0',
    });
    ready = true;
  } catch {
    ready = false;
  }
}

export async function showMobileAd(kind: MobileAdKind, onState: (playing: boolean) => void): Promise<MobileAdOutcome> {
  if (!Capacitor.isNativePlatform() || !ready) return 'finished';
  const adId = unitId(kind);
  const isTesting = import.meta.env.VITE_ADMOB_TESTING !== '0';
  onState(true);
  try {
    if (kind === 'rewarded') {
      await AdMob.prepareRewardVideoAd({ adId, isTesting });
      await AdMob.showRewardVideoAd();
    } else {
      await AdMob.prepareInterstitial({ adId, isTesting });
      await AdMob.showInterstitial();
    }
    onState(false);
    return 'finished';
  } catch {
    onState(false);
    return kind === 'rewarded' ? 'finished' : 'error';
  }
}
