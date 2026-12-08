import type { CgSdk } from '../env';

export type AdKind = 'midgame' | 'rewarded';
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
    return;
  }
}

export function requestAd(kind: AdKind, onState: (playing: boolean) => void): Promise<AdOutcome> {
  if (!adsOn() || (kind === 'rewarded' && adblock)) return Promise.resolve('disabled');
  const fn = sdk?.ad?.requestAd;
  if (!fn) {
    log.push(`ad:${kind}:sim`);
    return Promise.resolve('finished');
  }
  log.push(`ad:${kind}`);
  return new Promise<AdOutcome>((res) => {
    const end = (o: AdOutcome): void => {
      onState(false);
      res(o);
    };
    fn(kind, { adStarted: () => onState(true), adFinished: () => end('finished'), adError: () => end('error') });
  });
}
