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
export type BoosterId = 'undo' | 'magnet' | 'shuffle' | 'freeze';
export type Stars = 1 | 2 | 3;
export type Charges = Readonly<Record<BoosterId, number>>;

export type SlotItem = Readonly<{ uid: number; kind: ItemKind }>;
export type Row3 = readonly [SlotItem | null, SlotItem | null, SlotItem | null];
export type Cubby = Readonly<{ id: number; lock: number; layers: readonly Row3[] }>;
export type TrayItem = Readonly<{ uid: number; kind: ItemKind; fromCubby: number; fromSlot: 0 | 1 | 2 }>;

export type LevelSpec = Readonly<{
  level: number;
  name: string;
  cols: 2 | 3;
  rows: 3 | 4;
  layers: 2 | 3;
  kinds: number;
  triples: number;
  locks: number;
  seconds: number;
  vip: boolean;
}>;

export type Modal =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'title' }>
  | Readonly<{ kind: 'pause' }>
  | Readonly<{ kind: 'revive'; reason: 'tray' | 'time' }>
  | Readonly<{ kind: 'win'; stars: Stars; coins: number; doubled: boolean }>;

export type FxEvent =
  | Readonly<{ kind: 'fly'; item: ItemKind; fromCubby: number; fromSlot: 0 | 1 | 2; toSlot: number }>
  | Readonly<{ kind: 'pop'; item: ItemKind; slots: readonly number[]; combo: number; vip: boolean; coins: number }>
  | Readonly<{ kind: 'unlock'; cubbyId: number }>
  | Readonly<{ kind: 'reveal'; cubbyId: number }>
  | Readonly<{ kind: 'shuffle' }>
  | Readonly<{ kind: 'freeze' }>
  | Readonly<{ kind: 'undo' }>
  | Readonly<{ kind: 'win' }>
  | Readonly<{ kind: 'fail' }>
  | Readonly<{ kind: 'warn' }>;

export type SaveState = Readonly<{
  v: 3;
  level: number;
  coins: number;
  streak: number;
  charges: Charges;
  muted: boolean;
}>;

export type GameState = Readonly<{
  save: SaveState;
  spec: LevelSpec;
  cubbies: readonly Cubby[];
  tray: readonly TrayItem[];
  vip: ItemKind | null;
  timeLeft: number;
  freezeLeft: number;
  combo: number;
  comboLeft: number;
  score: number;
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
