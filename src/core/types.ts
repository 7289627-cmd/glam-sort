export type ItemKind =
  | 'latte'
  | 'lipstick'
  | 'perfume'
  | 'handbag'
  | 'sunglasses'
  | 'ring'
  | 'camera'
  | 'macaron'
  | 'crown'
  | 'cupcake'
  | 'donut'
  | 'heel'
  | 'headphones'
  | 'bear'
  | 'key'
  | 'envelope'
  | 'loupe'
  | 'potion';

export type BoosterId = 'undo' | 'magnet' | 'shuffle';
export type ThemeId = 'velvet' | 'rose' | 'sapphire' | 'emerald' | 'champagne' | 'berry';
export type Charges = Readonly<Record<BoosterId, number>>;

export type Tile = {
  readonly uid: number;
  readonly kind: ItemKind;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly mystery: boolean;
  readonly ice: boolean;
};

export type TrayItem = {
  readonly uid: number;
  readonly kind: ItemKind;
  readonly originX: number;
  readonly originY: number;
  readonly pickSeq: number;
  readonly originZ: number;
};

export type WaveSpec = {
  readonly wave: number;
  readonly layoutId: string;
  readonly layoutName: string;
  readonly upright?: boolean;
  readonly cols: number;
  readonly rows: number;
  readonly kinds: number;
  readonly triples: number;
  readonly mysteryCount: number;
  readonly iceCount: number;
};

export type SaveState = {
  readonly v: 8;
  readonly bestScore: number;
  readonly bestWave: number;
  readonly runs: number;
  readonly stars: number;
  readonly theme: ThemeId;
  readonly muted: boolean;
};

export type Modal =
  | { readonly kind: 'title' }
  | { readonly kind: 'none' }
  | { readonly kind: 'pause' }
  | { readonly kind: 'revive'; readonly toBest: number; readonly beatingBest: boolean }
  | { readonly kind: 'gameover'; readonly isNewBest: boolean; readonly toBest: number };

export type FxEvent =
  | {
      readonly kind: 'fly';
      readonly item: ItemKind;
      readonly fromUid: number;
      readonly toSlot: number;
      /** The first, second or third of its kind in the tray. */
      readonly nth: number;
    }
  | { readonly kind: 'mysteryReveal'; readonly tileUids: readonly number[] }
  | { readonly kind: 'iceShatter'; readonly tileUids: readonly number[] }
  | {
      readonly kind: 'pop';
      readonly item: ItemKind;
      readonly slots: readonly number[];
      readonly combo: number;
      readonly pts: number;
      /** One match is left after this one. */
      readonly last?: boolean;
    }
  | { readonly kind: 'waveClear'; readonly wave: number; readonly pts: number; readonly stars: number }
  | { readonly kind: 'milestone'; readonly tier: string; readonly booster: BoosterId }
  | { readonly kind: 'newBest' }
  | { readonly kind: 'magnet' }
  | { readonly kind: 'shuffle' }
  | { readonly kind: 'undo' }
  | { readonly kind: 'warn' }
  | { readonly kind: 'fail' };

export type GameState = {
  readonly save: SaveState;
  readonly spec: WaveSpec;
  readonly tiles: readonly Tile[];
  readonly tray: readonly TrayItem[];
  readonly charges: Charges;
  readonly score: number;
  readonly runBestStart: number;
  readonly beatBestThisRun: boolean;
  readonly tierIndex: number;
  readonly combo: number;
  readonly comboLeft: number;
  readonly idleSec: number;
  readonly cleared: number;
  readonly totalTriples: number;
  readonly revivesLeft: number;
  readonly modal: Modal;
  readonly adPlaying: boolean;
  readonly adCooldown: number;
  readonly seed: number;
  readonly nextUid: number;
};

export type Action =
  | { readonly type: 'tick'; readonly dt: number }
  | { readonly type: 'play' }
  | { readonly type: 'pick'; readonly tileUid: number }
  | { readonly type: 'booster'; readonly id: BoosterId; readonly free?: boolean }
  | { readonly type: 'revive' }
  | { readonly type: 'giveUp' }
  | { readonly type: 'restart' }
  | { readonly type: 'openModal'; readonly kind: 'none' | 'pause' }
  | { readonly type: 'selectTheme'; readonly id: ThemeId }
  | { readonly type: 'mute' }
  | { readonly type: 'ad'; readonly playing: boolean };

export type StepResult = {
  readonly state: GameState;
  readonly fx: readonly FxEvent[];
  readonly ad?: 'midgame';
};
