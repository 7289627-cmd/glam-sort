import type { CgSdk } from '../env';

export type AdKind = 'midgame' | 'rewarded';
export type AdOutcome = 'finished' | 'error' | 'disabled' | 'cancelled' | 'unavailable';
import type * as mobile from './mobile-ads';
type MobileAdsApi = typeof mobile;
let status: 'initializing' | 'ready' | 'unavailable' = 'unavailable';
let inFlight = false;
let painted = false;
export const hasPrivacyOptions = (): boolean => mobileMod?.hasPrivacyOptions() ?? false;
export async function showPrivacyOptions(): Promise<void> {
  await mobileMod?.showPrivacyOptions();
}
let sdk: CgSdk | null = null;
let mobileMod: MobileAdsApi | null = null;
let [adblock, live] = [false, false];
const log: string[] = [];
const adsOn = (): boolean => import.meta.env.VITE_ADS === 'on';
export const sdkLog = (): readonly string[] => log;
export const canRewarded = (): boolean =>
  adsOn() && !adblock && (mobileMod?.adsReady() ?? (status === 'ready' && sdk?.ad?.requestAd !== undefined));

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
    if (!raw.init) throw Error('Missing SDK init');
    adblock = await Promise.race([
      raw.init().then(() => checkAdblock(raw)),
      new Promise<never>((_, reject) => window.setTimeout(() => reject(Error('SDK timeout')), 3000)),
    ]);
    sdk = raw;
    log.push('init', 'loadingStart');
    raw.game?.loadingStart?.();
    wireSdk(raw, onMute, onAuth);
    status = 'ready';
  } catch {
    status = 'unavailable';
    sdk = null;
    log.push('standalone');
  }
}

export async function initSdk(onMute: (m: boolean) => void, onAuth: () => void): Promise<void> {
  status = 'initializing';
  painted = false;
  sdk = null;
  live = false;
  if (import.meta.env.VITE_PORTAL === 'mobile') {
    try {
      await initMobile();
      status = 'ready';
    } catch {
      status = 'unavailable';
    }
    return;
  }
  const raw = window.CrazyGames?.SDK;
  if (!raw || raw.environment === 'disabled') {
    status = 'unavailable';
    log.push('standalone');
    return;
  }
  await initCrazyGames(raw, onMute, onAuth);
}

export function loadingStop(): void {
  sdk?.game?.loadingStop?.();
  painted = true;
  log.push('loadingStop');
}

export function happytime(): void {
  sdk?.game?.happytime?.();
  log.push('happytime');
}

export function setLive(next: boolean): void {
  if (!painted || next === live) return;
  live = next;
  log.push(next ? 'gameplayStart' : 'gameplayStop');
  const g = sdk?.game;
  const event = next ? 'gameplayStart' : 'gameplayStop';
  g?.[event]?.();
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

function portalAd(kind: AdKind, onState: (playing: boolean) => void): Promise<AdOutcome> {
  const ad = sdk?.ad;
  if (!ad?.requestAd) return Promise.resolve('disabled');
  return new Promise<AdOutcome>((resolve) => {
    let ended = false;
    const end = (out: AdOutcome): void => {
      if (ended) return;
      ended = true;
      window.clearTimeout(timer);
      onState(false);
      resolve(out);
    };
    const timer = window.setTimeout(() => end('error'), 180000);
    onState(true);
    try {
      ad.requestAd?.(kind, { adFinished: () => end('finished'), adError: () => end('error') });
    } catch {
      end('error');
    }
  });
}

export async function requestAd(kind: AdKind, onState: (playing: boolean) => void): Promise<AdOutcome> {
  if (inFlight || !adsOn() || status !== 'ready' || adblock) return 'disabled';
  inFlight = true;
  log.push(`ad:${kind}`);
  try {
    if (mobileMod) return await mobileMod.showMobileAd(kind, onState);
    return await portalAd(kind, onState);
  } finally {
    inFlight = false;
  }
}
