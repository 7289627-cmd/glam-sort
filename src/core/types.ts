export const ITEMS = [
  'latte',
  'lipstick',
  'perfume',
  'donut',
  'handbag',
  'sunglasses',
  'ring',
  'crown',
  'macaron',
  'camera',
  'headphones',
  'cupcake',
  'key',
  'loupe',
  'heel',
  'bear',
  'potion',
  'envelope',
] as const;

export type ItemKind = (typeof ITEMS)[number];
export type BoosterId = 'undo' | 'magnet' | 'shuffle';
export type ThemeId = 'velvet' | 'rose' | 'sapphire' | 'emerald' | 'champagne' | 'berry';
export type Stars = 1 | 2 | 3;
export type Charges = Readonly<Record<BoosterId, number>>;

export type SlotItem = Readonly<{ uid: number; kind: ItemKind }>;
export type Cell = Readonly<{ id: number; stack: readonly SlotItem[] }>;
export type TrayItem = Readonly<{ uid: number; kind: ItemKind; fromCell: number }>;

export type LevelSpec = Readonly<{
  level: number;
  name: string;
  cols: 3 | 4;
  rows: 3 | 4;
  kinds: number;
  triples: number;
  chest?: boolean;
  unlockItem?: ItemKind;
}>;

export type Modal =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'map' }>
  | Readonly<{ kind: 'shop' }>
  | Readonly<{ kind: 'daily' }>
  | Readonly<{ kind: 'chest'; coins: number; booster: BoosterId; doubled: boolean }>
  | Readonly<{ kind: 'pause' }>
  | Readonly<{ kind: 'revive' }>
  | Readonly<{
      kind: 'win';
      stars: Stars;
      coins: number;
      doubled: boolean;
      isBest: boolean;
      chestBonus: boolean;
      dailyWin: boolean;
    }>;

export type FxEvent =
  | Readonly<{ kind: 'fly'; item: ItemKind; fromCell: number; toSlot: number; pair: boolean }>
  | Readonly<{ kind: 'pop'; item: ItemKind; slots: readonly number[]; combo: number; pts: number; coins: number }>
  | Readonly<{ kind: 'cellClear'; cellId: number }>
  | Readonly<{ kind: 'bonusMagnet' }>
  | Readonly<{ kind: 'boardClear'; wave: number; pts: number }>
  | Readonly<{ kind: 'reveal'; cellId: number }>
  | Readonly<{ kind: 'shuffle' }>
  | Readonly<{ kind: 'undo' }>
  | Readonly<{ kind: 'win' }>
  | Readonly<{ kind: 'fail' }>
  | Readonly<{ kind: 'warn' }>;

export type SaveState = Readonly<{
  v: 6;
  level: number;
  bestScore: number;
  coins: number;
  winStreak: number;
  charges: Charges;
  stars: Readonly<Record<string, Stars>>;
  theme: ThemeId;
  unlockedThemes: readonly ThemeId[];
  chestsClaimed: number;
  dailyDay: number;
  lastDailyDate: string;
  lastChallengeDate: string;
  muted: boolean;
}>;

export type GameState = Readonly<{
  save: SaveState;
  spec: LevelSpec;
  wave: 1 | 2 | 3;
  dailyMode: boolean;
  today: string;
  cells: readonly Cell[];
  tray: readonly TrayItem[];
  score: number;
  combo: number;
  comboLeft: number;
  charge: number;
  idleSec: number;
  cleared: number;
  totalTriples: number;
  revived: boolean;
  modal: Modal;
  adPlaying: boolean;
  adCooldown: number;
  seed: number;
  nextUid: number;
}>;

export type Action =
  | Readonly<{ type: 'start'; level?: number; daily?: boolean }>
  | Readonly<{ type: 'openModal'; kind: 'map' | 'shop' | 'daily' }>
  | Readonly<{ type: 'pick'; cellId: number }>
  | Readonly<{ type: 'tick'; dt: number }>
  | Readonly<{ type: 'booster'; id: BoosterId; free?: boolean }>
  | Readonly<{ type: 'buyBooster'; id: BoosterId }>
  | Readonly<{ type: 'selectTheme'; id: ThemeId }>
  | Readonly<{ type: 'openStarChest' }>
  | Readonly<{ type: 'doubleChest' }>
  | Readonly<{ type: 'claimDaily'; doubled?: boolean }>
  | Readonly<{ type: 'revive' }>
  | Readonly<{ type: 'doubleCoins' }>
  | Readonly<{ type: 'nextLevel' }>
  | Readonly<{ type: 'restart' }>
  | Readonly<{ type: 'pause'; on: boolean }>
  | Readonly<{ type: 'mute' }>
  | Readonly<{ type: 'ad'; playing: boolean }>;

export type StepResult = Readonly<{ state: GameState; fx: readonly FxEvent[]; ad?: 'midgame' }>;
