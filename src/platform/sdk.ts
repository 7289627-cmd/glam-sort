export type AdResult = { ok: true } | { ok: false; code: string };

interface CrazyGamesSDK {
  init?: () => Promise<void>;
  environment?: string;
  ad?: {
    hasAdblock?: () => Promise<boolean>;
    requestAd: (
      type: 'midgame' | 'rewarded',
      callbacks?: {
        adStarted?: () => void;
        adFinished?: () => void;
        adError?: (error: { code?: string; message?: string }) => void;
      }
    ) => void;
  };
  game?: {
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    reportGameCompletedPercentage?: (percent: number) => void;
    settings?: { muteAudio?: boolean };
    addSettingsChangeListener?: (cb: (s: { muteAudio?: boolean }) => void) => void;
  };
  user?: {
    addAuthListener?: (cb: () => void) => void;
    systemInfo?: { device?: { type?: 'desktop' | 'tablet' | 'mobile' } };
  };
  data?: {
    getItem?: (key: string) => string | null;
    setItem?: (key: string, value: string) => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSDK };
  }
}

export interface AdUIHooks {
  block: () => void;
  unblock: () => void;
  setAdMuted: (muted: boolean) => void;
}

const getSDK = (): CrazyGamesSDK | undefined =>
  typeof window !== 'undefined' ? window.CrazyGames?.SDK : undefined;

export class PlatformSDK {
  public readonly portal: 'crazygames' | 'standalone';
  public live = false;
  public adsOff: boolean;
  public adblock = false;
  public sdkLog: { t: number; fn: string; arg?: unknown }[] = [];

  private loadingStopped = false;
  private playing = false;
  private portalMuted = false;
  private lastHappyAt = 0;
  private lastAdAt = 0;
  private lastRewardOfferAt = 0;
  private sessionStartAt = Date.now();
  private resolveFirstGameplay!: () => void;

  public readonly firstGameplayStart: Promise<void>;
  public onPortalMute: (muted: boolean) => void = () => {};
  public onAuthChange: () => void = () => {};

  constructor() {
    const rawPortal = String(import.meta.env.VITE_PORTAL ?? 'standalone').toLowerCase();
    this.portal = rawPortal === 'crazygames' ? 'crazygames' : 'standalone';
    const rawAds = String(import.meta.env.VITE_ADS ?? 'off').toLowerCase();
    this.adsOff = rawAds === 'off' || rawAds === '0' || rawAds === 'false';
    this.firstGameplayStart = new Promise<void>((res) => {
      this.resolveFirstGameplay = res;
    });
  }

  private log(fn: string, arg?: unknown): void {
    this.sdkLog.push({ t: Date.now(), fn, arg });
  }

  public async init(): Promise<void> {
    const sdk = getSDK();
    if (this.portal !== 'crazygames' || !sdk) {
      return;
    }
    try {
      this.log('init');
      await Promise.race([
        sdk.init?.() ?? Promise.resolve(),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error('sdk-timeout')), 3000)),
      ]);
    } catch {
      return;
    }

    if (sdk.environment === 'disabled') {
      this.adsOff = true;
      return;
    }

    this.live = true;
    try {
      this.log('loadingStart');
      sdk.game?.loadingStart?.();
    } catch {}

    const initialMute = Boolean(sdk.game?.settings?.muteAudio);
    this.portalMuted = initialMute;
    this.onPortalMute(initialMute);

    try {
      sdk.game?.addSettingsChangeListener?.((next) => {
        if (typeof next?.muteAudio === 'boolean') {
          this.portalMuted = next.muteAudio;
          this.onPortalMute(next.muteAudio);
        }
      });
    } catch {}

    try {
      sdk.user?.addAuthListener?.(() => this.onAuthChange());
    } catch {}

    try {
      sdk.ad?.hasAdblock?.().then((has) => {
        this.adblock = Boolean(has);
      }).catch(() => {});
    } catch {}

    // Safety fallback so loadingStop always fires
    setTimeout(() => this.loadingStop(), 15_000);
  }

  public isPortalMuted(): boolean {
    return this.portalMuted;
  }

  public deviceType(): 'desktop' | 'tablet' | 'mobile' {
    const sdkType = this.live ? getSDK()?.user?.systemInfo?.device?.type : undefined;
    if (sdkType === 'desktop' || sdkType === 'tablet' || sdkType === 'mobile') return sdkType;
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      return Math.min(window.innerWidth, window.innerHeight) >= 700 ? 'tablet' : 'mobile';
    }
    return 'desktop';
  }

  public loadingStop(): void {
    if (this.loadingStopped) return;
    this.loadingStopped = true;
    this.log('loadingStop');
    if (this.live) {
      try {
        getSDK()?.game?.loadingStop?.();
      } catch {}
    }
  }

  public gameplayStart(): void {
    if (this.playing) return;
    this.playing = true;
    this.log('gameplayStart');
    if (this.live) {
      try {
        getSDK()?.game?.gameplayStart?.();
      } catch {}
    }
    this.resolveFirstGameplay();
  }

  public gameplayStop(): void {
    if (!this.playing) return;
    this.playing = false;
    this.log('gameplayStop');
    if (this.live) {
      try {
        getSDK()?.game?.gameplayStop?.();
      } catch {}
    }
  }

  public happytime(): void {
    const now = Date.now();
    if (now - this.lastHappyAt < 300_000) return;
    this.lastHappyAt = now;
    this.log('happytime');
    if (this.live) {
      try {
        getSDK()?.game?.happytime?.();
      } catch {}
    }
  }

  public reportCompletion(percent: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    this.log('reportCompletion', clamped);
    if (this.live) {
      try {
        getSDK()?.game?.reportGameCompletedPercentage?.(clamped);
      } catch {}
    }
  }

  /** CrazyGames Basic Launch & adblock: hide all rewarded buttons cleanly. */
  public canShowRewardedButtons(): boolean {
    return this.live && !this.adsOff && !this.adblock;
  }

  public canOfferMidgame(casesSolved: number, tutorialDone: boolean, usedOvertime: boolean): boolean {
    if (!this.live || this.adsOff || this.adblock) return false;
    if (!tutorialDone || casesSolved < 2 || usedOvertime) return false;
    const now = Date.now();
    if (now - this.sessionStartAt < 180_000) return false;
    if (this.lastAdAt > 0 && now - this.lastAdAt < 180_000) return false;
    return true;
  }

  public requestAd(type: 'midgame' | 'rewarded', hooks: AdUIHooks): Promise<AdResult> {
    if (!this.live || this.adsOff) {
      return Promise.resolve({ ok: false, code: 'unavailable' });
    }
    const sdk = getSDK();
    if (!sdk?.ad?.requestAd) {
      return Promise.resolve({ ok: false, code: 'unavailable' });
    }
    if (type === 'rewarded') {
      this.lastRewardOfferAt = Date.now();
    }
    this.log('requestAd', type);
    return new Promise<AdResult>((resolve) => {
      let settled = false;
      hooks.block();
      const finish = (res: AdResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        hooks.setAdMuted(this.portalMuted);
        hooks.unblock();
        if (res.ok) this.lastAdAt = Date.now();
        resolve(res);
      };
      const timeoutId = setTimeout(() => finish({ ok: false, code: 'timeout' }), 60_000);
      try {
        sdk.ad!.requestAd(type, {
          adStarted: () => {
            this.log('adStarted', type);
            hooks.setAdMuted(true);
          },
          adFinished: () => {
            this.log('adFinished', type);
            finish({ ok: true });
          },
          adError: (err) => {
            const code = err?.code || 'other';
            this.log('adError', { type, code });
            if (code === 'adblock') this.adblock = true;
            if (code === 'adsDisabled') this.adsOff = true;
            finish({ ok: false, code });
          },
        });
      } catch {
        finish({ ok: false, code: 'exception' });
      }
    });
  }

  public dataGet(key: string): string | null {
    if (this.live) {
      try {
        return getSDK()?.data?.getItem?.(key) ?? null;
      } catch {}
    }
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  public dataSet(key: string, value: string): void {
    if (this.live) {
      try {
        getSDK()?.data?.setItem?.(key, value);
        return;
      } catch {}
    }
    try {
      localStorage.setItem(key, value);
    } catch {}
  }

  public getLastRewardOfferAt(): number {
    return this.lastRewardOfferAt;
  }
}
