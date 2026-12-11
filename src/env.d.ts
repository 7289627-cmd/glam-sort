/// <reference types="vite/client" />
import type { CgAction, CgState } from './core/cg-types';
import type { Action, GameState } from './core/types';

export type CgAdCallbacks = Readonly<{
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (e: unknown) => void;
}>;
export type CgSdk = Readonly<{
  environment?: string;
  init?: () => Promise<void>;
  game?: Readonly<{
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    settings?: Readonly<{ muteAudio?: boolean }>;
    addSettingsChangeListener?: (cb: (s: Readonly<{ muteAudio?: boolean }>) => void) => void;
  }>;
  ad?: Readonly<{
    requestAd?: (t: 'midgame' | 'rewarded', cb: CgAdCallbacks) => void;
    hasAdblock?: () => Promise<boolean>;
  }>;
  data?: Readonly<{ getItem?: (k: string) => string | null; setItem?: (k: string, v: string) => void }>;
  user?: Readonly<{ addAuthListener?: (cb: () => void) => void }>;
}>;
export type QaApi = Readonly<{
  state: () => GameState;
  dispatch: (a: Action) => void;
  sdkLog: () => readonly string[];
}>;
export type CgQaApi = Readonly<{
  state: () => CgState;
  dispatch: (a: CgAction) => void;
  sdkLog: () => readonly string[];
}>;
declare global {
  interface ImportMetaEnv {
    readonly VITE_PORTAL: string;
    readonly VITE_ADS: string;
    readonly VITE_QA: string;
    readonly VITE_BANNERS: string;
    readonly VITE_ADMOB_TESTING?: string;
    readonly VITE_ADMOB_INTERSTITIAL_ANDROID?: string;
    readonly VITE_ADMOB_REWARDED_ANDROID?: string;
    readonly VITE_ADMOB_INTERSTITIAL_IOS?: string;
    readonly VITE_ADMOB_REWARDED_IOS?: string;
  }
  interface Window {
    CrazyGames?: Readonly<{ SDK?: CgSdk }>;
    __QA__?: QaApi;
    __CG_QA__?: CgQaApi;
  }
}
