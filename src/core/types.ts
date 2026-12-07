// src/core/types.ts — the whole game vocabulary. Types only; zero logic.

// ── Primitives ──────────────────────────────────────────────────────────────
export type Vec2 = Readonly<{ x: number; y: number }>;
/** Plate-normalised ellipse: x,y in [0,1]; rx = fraction of plate WIDTH, ry = fraction of plate HEIGHT. */
export type Ellipse = readonly [x: number, y: number, rx: number, ry: number];
export type CaseId = 'manor' | 'express' | 'masquerade' | 'lighthouse';
export type SkillId = 'loupe' | 'uv' | 'hound' | 'flash';
export type Need = 'eye' | 'loupe' | 'uv';
export type Gem = 'key' | 'vial' | 'lens' | 'seal' | 'file' | 'badge';
export type SuspectIx = 0 | 1 | 2 | 3;
export type Stars = 1 | 2 | 3;
export type Charges = Readonly<Record<SkillId, number>>;

// ── Content: authored (content/*.ts) + generated (content/zones.gen.ts) ─────
type Geo = Readonly<{ id: string; label: string; hit: Ellipse; z: number }>;
export type ClueZone =
  | (Geo & Readonly<{ kind: 'item'; need: 'eye' | 'loupe' }>)
  | (Geo & Readonly<{ kind: 'trace'; need: 'uv' }>)
  | (Geo & Readonly<{ kind: 'exhibit'; need: Need; exhibit: 'A' | 'B' }>);

export type Reveal = Readonly<{ trait: string; line: string }>;
export type LabGoal =
  Readonly<{ kind: 'collect'; gem: Gem; count: number }> | Readonly<{ kind: 'unlock'; locks: readonly number[] }>;
export type Examine =
  Readonly<{ game: 'dust' }> | Readonly<{ game: 'tumbler' }> | Readonly<{ game: 'shred'; note: string }>;
export type Beat =
  | Readonly<{ kind: 'coldOpen' }>
  | Readonly<{ kind: 'hunt'; light: 'day' | 'blacklight'; pick: number; must: string }>
  | Readonly<{ kind: 'examine'; zone: string; test: Examine; reveals: Reveal }>
  | Readonly<{ kind: 'lab'; goal: LabGoal; moves: number; reveals: Reveal }>
  | Readonly<{ kind: 'accuse' }>;

export type Suspect = Readonly<{ name: string; role: string; alibi: string; has: readonly string[] }>;
export type Panel = Readonly<{ caption: string; focus: Vec2 }>;
export type Light = Readonly<{
  at: Vec2;
  r: number;
  rgb: readonly [number, number, number];
  flicker: 'steady' | 'candle' | 'storm';
}>;
export type CaseSpec = Readonly<{
  id: CaseId;
  title: string;
  place: string;
  par: number;
  panels: readonly [Panel, Panel, Panel];
  suspects: readonly [Suspect, Suspect, Suspect, Suspect];
  culprit: SuspectIx;
  lights: readonly Light[];
  beats: readonly Beat[];
  reveal: string;
}>;

// ── Runtime: plain JSON (no Set/Map/class) so QA, saves and tests can snapshot it ──
export type LensState =
  Readonly<{ kind: 'off' }> | Readonly<{ kind: 'loupe'; at: Vec2 }> | Readonly<{ kind: 'uv'; at: Vec2 }>;
export type Boost =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'hound'; target: string; left: number }>
  | Readonly<{ kind: 'flash'; left: number }>;
export type HuntState = Readonly<{
  light: 'day' | 'blacklight';
  targets: readonly string[];
  found: readonly string[];
  lens: LensState;
  boost: Boost;
  clock: number;
  fumble: number;
  misses: readonly number[];
}>;

export type Power = 'none' | 'laserH' | 'laserV' | 'bomb';
export type Tile =
  Readonly<{ id: number; kind: 'gem'; gem: Gem; power: Power }> | Readonly<{ id: number; kind: 'prism' }>;
export type Grid = readonly (Tile | null)[];
export type LabState = Readonly<{
  grid: Grid;
  locks: readonly number[];
  movesLeft: number;
  got: number;
  seed: number;
  nextId: number;
  frames: readonly Grid[];
  armed: SkillId | null;
}>;

export type MiniGameState =
  | Readonly<{ game: 'dust'; left: number; brushed: readonly number[] }>
  | Readonly<{ game: 'tumbler'; left: number; ring: 0 | 1 | 2; deg: readonly [number, number, number] }>
  | Readonly<{ game: 'shred'; left: number; order: readonly number[]; held: number | null }>;

export type Play =
  | Readonly<{ kind: 'coldOpen'; panel: 0 | 1 | 2; t: number }>
  | Readonly<{ kind: 'hunt'; hunt: HuntState }>
  | Readonly<{ kind: 'examine'; mini: MiniGameState }>
  | Readonly<{ kind: 'lab'; lab: LabState }>
  | Readonly<{ kind: 'labFailed'; lab: LabState }>
  | Readonly<{ kind: 'accuse'; focus: SuspectIx | null }>;
export type Run = Readonly<{
  caseId: CaseId;
  daily: string | null;
  seed: number;
  beat: number;
  play: Play;
  traits: readonly string[];
  wrong: number;
  overPar: boolean;
  seconds: number;
}>;
export type Screen =
  | Readonly<{ kind: 'title' }>
  | Readonly<{ kind: 'run'; run: Run }>
  | Readonly<{ kind: 'result'; caseId: CaseId; stars: Stars; daily: boolean; rewardUsed: boolean }>;
export type Overlay = 'none' | 'pause' | 'ad';
export type AppState = Readonly<{ save: SaveState; screen: Screen; overlay: Overlay; adCooldown: number }>;

// ── Persistence (CrazyGames Data module -> localStorage fallback) ─────────────
export type CaseRecord = Readonly<{ stars: Stars; best: number }>;
export type SaveState = Readonly<{
  v: 2;
  solved: Readonly<Partial<Record<CaseId, CaseRecord>>>;
  charges: Charges;
  daily: Readonly<{ day: string; streak: number }> | null;
  settings: Readonly<{ music: number; sfx: number; motion: 'full' | 'reduced' }>;
}>;

// ── Input -> reducer (nested unions keep every switch <= 6 cases -> complexity <= 8) ──
export type Tap = Readonly<{ at: Vec2; shift: Vec2; slop: number; lensR: number }>;
export type HuntAction =
  | Readonly<{ kind: 'tap'; tap: Tap }>
  | Readonly<{ kind: 'lens'; lens: LensState }>
  | Readonly<{ kind: 'skill'; skill: 'hound' | 'flash' }>;
export type LabAction =
  | Readonly<{ kind: 'swap'; a: number; b: number }>
  | Readonly<{ kind: 'arm'; skill: SkillId }>
  | Readonly<{ kind: 'aim'; cell: number }>
  | Readonly<{ kind: 'retry' }>;
export type MiniAction =
  | Readonly<{ kind: 'brush'; cells: readonly number[] }>
  | Readonly<{ kind: 'stop' }>
  | Readonly<{ kind: 'pick'; strip: number }>;
export type Reward = 'charges' | 'moves';
export type NavAction =
  | Readonly<{ kind: 'start'; caseId: CaseId; day: string | null }>
  | Readonly<{ kind: 'next'; all: boolean }>
  | Readonly<{ kind: 'title' }>
  | Readonly<{ kind: 'pause'; on: boolean }>
  | Readonly<{ kind: 'ad'; playing: boolean }>
  | Readonly<{ kind: 'reward'; reward: Reward }>;
export type Action =
  | Readonly<{ type: 'tick'; dt: number }>
  | Readonly<{ type: 'hunt'; a: HuntAction }>
  | Readonly<{ type: 'lab'; a: LabAction }>
  | Readonly<{ type: 'mini'; a: MiniAction }>
  | Readonly<{ type: 'accuse'; who: SuspectIx; confirm: boolean }>
  | Readonly<{ type: 'nav'; a: NavAction }>;

// ── Reducer output: effects are data; main.ts executes them ─────────────────
export type Sfx =
  | 'tap'
  | 'find'
  | 'exhibit'
  | 'miss'
  | 'lens'
  | 'skill'
  | 'match'
  | 'special'
  | 'crack'
  | 'busted'
  | 'wrong'
  | 'page'
  | 'thunder';
export type AdRequest = Readonly<{ type: 'midgame' }> | Readonly<{ type: 'rewarded'; reward: Reward }>;
export type Effect =
  | Readonly<{ kind: 'sfx'; sfx: Sfx }>
  | Readonly<{ kind: 'found'; zone: string }>
  | Readonly<{ kind: 'ad'; ad: AdRequest }>
  | Readonly<{ kind: 'happy' }>;
export type Step = Readonly<{ state: AppState; fx: readonly Effect[] }>;
