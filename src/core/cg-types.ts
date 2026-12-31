import type { BoutiqueLevels, StationId } from './cg-boutique';
import type { BoosterId, Charges, FxEvent, ThemeId, Tile, TrayItem, WaveSpec } from './types';

export type CgMode = 'journey' | 'daily';
export type CgTab = 'play' | 'map' | 'boutique';

export type CgSave = {
  readonly bonus: Charges;
  readonly v: 9;
  /** Names the portal save this copy belongs to; empty until the portal has answered once. */
  readonly tag: string;
  readonly bestScore: number;
  readonly unlockedStage: number;
  readonly stageStars: Readonly<Record<string, number>>;
  readonly stars: number;
  readonly totalStarsEarned: number;
  readonly boutique: BoutiqueLevels;
  readonly dailyDoneDay: string;
  readonly dailyStreak: number;
  /** The longest daily streak so far. */
  readonly dailyBest: number;
  /** New stages cleared in a row. Every third one gives a booster. */
  readonly winStreak: number;
  /** Tries lost since the last new stage was cleared. */
  readonly losses: number;
  readonly theme: ThemeId;
  readonly musicOff: boolean;
  readonly effectsOff: boolean;
  readonly muted: boolean;
  readonly runs: number;
};

export type CgModal =
  | { readonly kind: 'none' }
  | { readonly kind: 'pause' }
  | {
      readonly kind: 'clear';
      readonly stage: number;
      readonly layoutName: string;
      /** Everything won on this stage, the bonus for clearing it included. */
      readonly pts: number;
      readonly stars: number;
      readonly bonusStars: number;
      readonly isDaily: boolean;
      /** The win streak, if this was a new stage. */
      readonly streak?: number;
      /** The boutique piece bought on this card. */
      readonly bought?: StationId;
    }
  | { readonly kind: 'revive'; readonly toBest: number; readonly beatingBest: boolean }
  | { readonly kind: 'gameover'; readonly isNewBest: boolean; readonly toBest: number };

export type CgFxEvent =
  | FxEvent
  | { readonly kind: 'upgrade'; readonly stationId: StationId; readonly tier: number; readonly booster: BoosterId };

export type CgState = {
  readonly save: CgSave;
  readonly mode: CgMode;
  readonly tab: CgTab;
  readonly pendingClear: boolean;
  readonly parked: CgState | null; // the other mode's board, waiting where it was left
  readonly today: string;
  readonly dayKey: string;
  readonly spec: WaveSpec;
  readonly tiles: readonly Tile[];
  readonly tray: readonly TrayItem[];
  readonly charges: Charges;
  /** Boosters won by playing. A lost stage gives them back, the ones already used too. */
  readonly won: Charges;
  readonly score: number;
  /** The score this stage began with. */
  readonly stageFrom: number;
  readonly runBestStart: number;
  readonly beatBestThisRun: boolean;
  readonly tierIndex: number;
  readonly combo: number;
  readonly comboLeft: number;
  readonly idleSec: number;
  readonly cleared: number;
  readonly totalTriples: number;
  readonly revivesLeft: number;
  readonly modal: CgModal;
  readonly adPlaying: boolean;
  readonly adCooldown: number;
  readonly seed: number;
  readonly nextUid: number;
};

export type CgAction =
  | { readonly type: 'tick'; readonly dt: number }
  | { readonly type: 'pick'; readonly tileUid: number }
  | { readonly type: 'booster'; readonly id: BoosterId; readonly free?: boolean }
  | { readonly type: 'nextStage' }
  | { readonly type: 'startStage'; readonly stage: number }
  | { readonly type: 'refreshDay'; readonly dayKey: string }
  | { readonly type: 'startDaily'; readonly dayKey?: string }
  | { readonly type: 'switchTab'; readonly tab: CgTab }
  | { readonly type: 'upgradeStation'; readonly id: StationId; readonly price?: number }
  | { readonly type: 'revive' }
  | { readonly type: 'restart' }
  | { readonly type: 'openModal'; readonly kind: 'none' | 'pause' }
  | { readonly type: 'selectTheme'; readonly id: ThemeId }
  | { readonly type: 'audio'; readonly channel: 'musicOff' | 'effectsOff' }
  | { readonly type: 'mute' }
  | { readonly type: 'adoptSave'; readonly save: CgSave }
  | { readonly type: 'ad'; readonly playing: boolean };

export type CgStepResult = {
  readonly state: CgState;
  readonly fx: readonly CgFxEvent[];
  readonly ad?: 'midgame';
};
