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
  /** This store also takes the boards in play. */
  keepsBoards?: boolean;
  user?: Readonly<{ addAuthListener?: (cb: () => void) => void }>;
}>;
export type ClaudeSnap = Readonly<{
  data: () => Readonly<Record<string, unknown>> | undefined;
  metadata: Readonly<{ fromCache: boolean; hasPendingWrites: boolean }>;
}>;
export type ClaudeDoc = Readonly<{
  set: (data: Readonly<Record<string, unknown>>) => Promise<void>;
  onSnapshot: (next: (snap: ClaudeSnap) => void, error: (e: unknown) => void) => () => void;
}>;
type ClaudeParts = Readonly<{
  db: Readonly<{ doc: (path: string) => ClaudeDoc }>;
  user: Readonly<{ id: () => Promise<string | null> }>;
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
    /** What a claude.ai page offers. null: this view may not use that part. */
    claude?: Readonly<{ use: <K extends keyof ClaudeParts>(part: K) => Promise<ClaudeParts[K] | null> }>;
    __QA__?: QaApi;
    __CG_QA__?: CgQaApi;
  }
}
