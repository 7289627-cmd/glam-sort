import type { AdRequest } from '../core/types';
import type { CgSdk } from '../env';

export type AdOutcome = 'finished' | 'error' | 'disabled';
let sdk: CgSdk | null = null;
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

export async function initSdk(onMute: (m: boolean) => void, onAuth: () => void): Promise<void> {
  const raw = window.CrazyGames?.SDK;
  if (!raw || raw.environment === 'disabled') {
    log.push('standalone');
    return;
  }
  try {
    const p = raw.init ? raw.init() : Promise.resolve();
    await Promise.race([p, new Promise<void>((r) => window.setTimeout(r, 3000))]);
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

export const loadingStop = (): void => {
  sdk?.game?.loadingStop?.();
  log.push('loadingStop');
};
export const happytime = (): void => {
  sdk?.game?.happytime?.();
  log.push('happytime');
};
export function setLive(next: boolean): void {
  if (next === live) return;
  live = next;
  const g = sdk?.game;
  if (g) (next ? g.gameplayStart : g.gameplayStop)?.();
  log.push(next ? 'gameplayStart' : 'gameplayStop');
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
    // ignore storage limits
  }
}
export function requestAd(req: AdRequest, onState: (playing: boolean) => void): Promise<AdOutcome> {
  if (!adsOn() || (req.type === 'rewarded' && adblock)) return Promise.resolve('disabled');
  const fn = sdk?.ad?.requestAd;
  if (!fn) {
    log.push(`ad:${req.type}:sim`);
    return Promise.resolve('finished');
  }
  log.push(`ad:${req.type}`);
  return new Promise<AdOutcome>((res) =>
    fn(req.type, {
      adStarted: () => onState(true),
      adFinished: () => {
        onState(false);
        res('finished');
      },
      adError: () => {
        onState(false);
        res('error');
      },
    }),
  );
}
