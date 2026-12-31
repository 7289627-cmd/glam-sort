import type { CgSdk } from '../env';

export type AdKind = 'midgame' | 'rewarded';
import { runAd } from './ad-request';
export { tapDuringAd } from './ad-request';
import type { AdHooks, AdOutcome } from './ad-request';
import { claudeStore } from './claude-store';
import type * as mobile from './mobile-ads';
type MobileAdsApi = typeof mobile;
let status: 'initializing' | 'ready' | 'unavailable' = 'unavailable';
let inFlight = false;
let painted = false;
export const hasPrivacyOptions = (): boolean => mobileMod?.hasPrivacyOptions() ?? false;
export async function showPrivacyOptions(): Promise<void> {
  await mobileMod?.showPrivacyOptions();
}
const OPEN_MS = 3000;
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

async function checkAdblock(raw: CgSdk): Promise<void> {
  try {
    adblock = (await raw.ad?.hasAdblock?.()) === true;
  } catch {
    adblock = false;
  }
}

async function initMobile(): Promise<void> {
  const mod: MobileAdsApi = await import('./mobile-ads');
  mobileMod = mod;
  await mod.initMobileAds();
  log.push('mobile:init');
}

function reportLoading(raw: CgSdk): void {
  log.push('loadingStart');
  raw.game?.loadingStart?.();
}

/** The SDK missed the first gameplayStart if it arrived after the game opened. */
function resumePlay(raw: CgSdk): void {
  if (live) raw.game?.gameplayStart?.();
}

async function connect(raw: CgSdk, onMute: (m: boolean) => void, onAuth: () => void): Promise<void> {
  try {
    if (!raw.init) throw Error('Missing SDK init');
    await raw.init();
    if (raw.environment === 'disabled') throw Error('SDK disabled on this site');
    log.push('init');
    if (painted) resumePlay(raw);
    else reportLoading(raw);
    wireSdk(raw, onMute, onAuth);
    sdk = raw;
    status = 'ready';
    void checkAdblock(raw);
  } catch {
    status = 'unavailable';
    log.push('standalone');
  }
}

/**
 * The real init can take 17 seconds on a slow line (7 to find the site, 10 for the save), so the game opens
 * after OPEN_MS without it. `onLate` runs if the SDK still arrives after that.
 */
export async function initSdk(
  onMute: (m: boolean) => void,
  onAuth: () => void,
  onLate: () => void = () => undefined,
): Promise<void> {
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
  const raw = window.CrazyGames?.SDK ?? claudeStore();
  if (!raw || raw.environment === 'disabled') {
    status = 'unavailable';
    log.push('standalone');
    return;
  }
  let opened = false;
  const arrival = connect(raw, onMute, onAuth).then(() => {
    if (opened && sdk) onLate();
  });
  await Promise.race([arrival, new Promise<void>((resolve) => window.setTimeout(resolve, OPEN_MS))]);
  opened = true;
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

export const portalKeepsBoards = (): boolean => sdk?.keepsBoards === true;
export const hasPortalStore = (): boolean => sdk?.data?.getItem !== undefined;

/** undefined: no portal store, or it could not be read. null: the store works and has nothing under this key. */
export function readPortal(k: string): string | null | undefined {
  try {
    return sdk?.data?.getItem ? (sdk.data.getItem(k) ?? null) : undefined;
  } catch {
    return undefined;
  }
}

export function writePortal(k: string, v: string): boolean {
  if (!sdk?.data?.setItem) return false;
  try {
    sdk.data.setItem(k, v);
    return true;
  } catch {
    return false;
  }
}

export function readLocal(k: string): string | null {
  try {
    return window.localStorage.getItem(k);
  } catch {
    return null;
  }
}

export function writeLocal(k: string, v: string): boolean {
  try {
    window.localStorage.setItem(k, v);
    return true;
  } catch {
    return false;
  }
}

export function dropLocal(k: string): void {
  try {
    window.localStorage.removeItem(k);
  } catch {
    return;
  }
}

function portalAd(kind: AdKind, hooks: AdHooks): Promise<AdOutcome> {
  const ad = sdk?.ad;
  if (!ad?.requestAd) return Promise.resolve('disabled');
  return runAd(hooks, ({ started, end }) => {
    try {
      ad.requestAd?.(kind, {
        adStarted: started,
        adFinished: () => end('finished'),
        adError: () => end('error'),
      });
    } catch {
      end('error');
    }
  });
}

/** In the apps, a reward asked for while the ad between two stages is still on its way comes as if there was no ad. */
function refusal(kind: AdKind): AdOutcome | null {
  if (inFlight) return mobileMod && kind === 'rewarded' ? 'unavailable' : 'disabled';
  return !adsOn() || status !== 'ready' || adblock ? 'disabled' : null;
}

export async function requestAd(
  kind: AdKind,
  onState: AdHooks['onState'],
  more: Omit<AdHooks, 'onState'> = {},
): Promise<AdOutcome> {
  const no = refusal(kind);
  if (no !== null) return no;
  inFlight = true;
  log.push(`ad:${kind}`);
  try {
    if (mobileMod) return await mobileMod.showMobileAd(kind, onState, more);
    return await portalAd(kind, { ...more, onState });
  } finally {
    inFlight = false;
  }
}
