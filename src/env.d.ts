/// <reference types="vite/client" />
import type { Action, AppState, Vec2 } from './core/types';

export type CgAdCallbacks = Readonly<{
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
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
    requestAd?: (type: 'midgame' | 'rewarded', cb: CgAdCallbacks) => void;
    hasAdblock?: () => Promise<boolean>;
  }>;
  data?: Readonly<{
    getItem?: (key: string) => string | null;
    setItem?: (key: string, value: string) => void;
  }>;
  user?: Readonly<{
    addAuthListener?: (cb: () => void) => void;
  }>;
}>;

export type QaApi = Readonly<{
  state: () => AppState;
  dispatch: (a: Action) => void;
  zoneAt: (id: string) => Vec2 | null;
  setTilt: (x: number, y: number) => void;
  renderer: () => 'gl' | '2d';
  sdkLog: () => readonly string[];
  audioMuted: () => boolean;
}>;

declare global {
  interface ImportMetaEnv {
    readonly VITE_PORTAL: string;
    readonly VITE_ADS: string;
    readonly VITE_QA: string;
    readonly VITE_BANNERS: string;
  }
  interface Window {
    CrazyGames?: Readonly<{ SDK?: CgSdk }>;
    __QA__?: QaApi;
  }
}
