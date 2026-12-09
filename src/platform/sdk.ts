import type { CgSdk } from '../env';

export type AdKind = 'midgame' | 'rewarded';
export type AdOutcome = 'finished' | 'error' | 'disabled';
type MobileAdsApi = Readonly<{
  initMobileAds: () => Promise<void>;
  showMobileAd: (kind: AdKind, onState: (playing: boolean) => void) => Promise<AdOutcome>;
}>;
let sdk: CgSdk | null = null;
let mobileMod: MobileAdsApi | null = null;
let [adblock, live] = [false, false];
const log: string[] = [];
const adsOn = (): boolean => import.meta.env.VITE_ADS !== 'off';
export const sdkLog = (): readonly string[] => log;
export const canRewarded = (): boolean => adsOn() && !adblock;

function wireSdk(raw: CgSdk, onMute: (m: boolean) => void, onAuth: () => void): void {
  if (raw.game?.settings?.muteAudio === true) onMute(true);
  raw.game?.addSettingsChangeListener?.((st) => onMute(st.muteAudio === true));
  raw.user?.addAuthListener?.(() => {
    log.push('authChange');
    onAuth();
  });
}

const checkAdblock = (raw: CgSdk): Promise<boolean> =>
  raw.ad?.hasAdblock ? raw.ad.hasAdblock().catch(() => false) : Promise.resolve(false);

async function initMobile(): Promise<void> {
  const mod: MobileAdsApi = await import('./mobile-ads');
  mobileMod = mod;
  await mod.initMobileAds();
  log.push('mobile:init');
}

async function initCrazyGames(raw: CgSdk, onMute: (m: boolean) => void, onAuth: () => void): Promise<void> {
  try {
    await Promise.race([
      raw.init ? raw.init() : Promise.resolve(),
      new Promise<void>((r) => window.setTimeout(r, 3000)),
    ]);
    sdk = raw;
    log.push('init', 'loadingStart');
    raw.game?.loadingStart?.();
    wireSdk(raw, onMute, onAuth);
    adblock = await checkAdblock(raw);
  } catch {
    sdk = null;
    log.push('standalone');
  }
}

export async function initSdk(onMute: (m: boolean) => void, onAuth: () => void): Promise<void> {
  if (import.meta.env.VITE_PORTAL === 'mobile') {
    await initMobile();
    return;
  }
  const raw = window.CrazyGames?.SDK;
  if (!raw || raw.environment === 'disabled') {
    log.push('standalone');
    return;
  }
  await initCrazyGames(raw, onMute, onAuth);
}

export function loadingStop(): void {
  sdk?.game?.loadingStop?.();
  log.push('loadingStop');
}

export function happytime(): void {
  sdk?.game?.happytime?.();
  log.push('happytime');
}

export function setLive(next: boolean): void {
  if (next === live) return;
  live = next;
  log.push(next ? 'gameplayStart' : 'gameplayStop');
  const g = sdk?.game;
  if (!g) return;
  if (next) g.gameplayStart?.();
  else g.gameplayStop?.();
}

export function readData(k: string): string | null {
  try {
    return sdk?.data?.getItem ? sdk.data.getItem(k) : window.localStorage.getItem(k);
  } catch {
    return null;
  }
}

export function writeData(k: string, v: string): void {
  try {
    if (sdk?.data?.setItem) sdk.data.setItem(k, v);
    else window.localStorage.setItem(k, v);
  } catch {
    return;
  }
}

export function requestAd(kind: AdKind, onState: (playing: boolean) => void): Promise<AdOutcome> {
  if (!adsOn() || (kind === 'rewarded' && adblock)) return Promise.resolve('disabled');
  if (mobileMod) {
    log.push(`ad:${kind}:mobile`);
    return mobileMod.showMobileAd(kind, onState);
  }
  const ad = sdk?.ad;
  if (!ad?.requestAd) {
    log.push(`ad:${kind}:sim`);
    return Promise.resolve('finished');
  }
  log.push(`ad:${kind}`);
  return new Promise<AdOutcome>((res) => {
    const end = (o: AdOutcome): void => {
      onState(false);
      res(o);
    };
    ad.requestAd?.(kind, {
      adStarted: () => onState(true),
      adFinished: () => end('finished'),
      adError: () => end('error'),
    });
  });
}
