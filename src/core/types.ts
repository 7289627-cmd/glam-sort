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
export type Stars = 1 | 2 | 3;
export type Charges = Readonly<Record<BoosterId, number>>;

export type SlotItem = Readonly<{ uid: number; kind: ItemKind }>;
export type Row3 = readonly [SlotItem | null, SlotItem | null, SlotItem | null];
export type Cubby = Readonly<{ id: number; layers: readonly Row3[] }>;
export type TrayItem = Readonly<{ uid: number; kind: ItemKind; fromCubby: number; fromSlot: 0 | 1 | 2 }>;

export type LevelSpec = Readonly<{
  level: number;
  cols: 2 | 3;
  rows: 3 | 4;
  layers: 2 | 3;
  kinds: number;
  triples: number;
}>;

export type Modal =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'title' }>
  | Readonly<{ kind: 'pause' }>
  | Readonly<{ kind: 'revive' }>
  | Readonly<{ kind: 'win'; stars: Stars; coins: number; doubled: boolean; isBest: boolean }>;

export type FxEvent =
  | Readonly<{ kind: 'fly'; item: ItemKind; fromCubby: number; fromSlot: 0 | 1 | 2; toSlot: number; pair: boolean }>
  | Readonly<{ kind: 'pop'; item: ItemKind; slots: readonly number[]; combo: number; pts: number; coins: number }>
  | Readonly<{ kind: 'cubbyClear'; cubbyId: number }>
  | Readonly<{ kind: 'bonusMagnet' }>
  | Readonly<{ kind: 'boardClear'; wave: number; pts: number }>
  | Readonly<{ kind: 'reveal'; cubbyId: number }>
  | Readonly<{ kind: 'shuffle' }>
  | Readonly<{ kind: 'undo' }>
  | Readonly<{ kind: 'win' }>
  | Readonly<{ kind: 'fail' }>
  | Readonly<{ kind: 'warn' }>;

export type SaveState = Readonly<{
  v: 4;
  level: number;
  bestScore: number;
  coins: number;
  charges: Charges;
  muted: boolean;
}>;

export type GameState = Readonly<{
  save: SaveState;
  spec: LevelSpec;
  wave: 1 | 2 | 3;
  cubbies: readonly Cubby[];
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
  | Readonly<{ type: 'start' }>
  | Readonly<{ type: 'pick'; cubbyId: number; slot: 0 | 1 | 2 }>
  | Readonly<{ type: 'tick'; dt: number }>
  | Readonly<{ type: 'booster'; id: BoosterId; free?: boolean }>
  | Readonly<{ type: 'revive' }>
  | Readonly<{ type: 'doubleCoins' }>
  | Readonly<{ type: 'nextLevel' }>
  | Readonly<{ type: 'restart' }>
  | Readonly<{ type: 'pause'; on: boolean }>
  | Readonly<{ type: 'mute' }>
  | Readonly<{ type: 'ad'; playing: boolean }>;

export type StepResult = Readonly<{ state: GameState; fx: readonly FxEvent[]; ad?: 'midgame' }>;
