export type Vec2 = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };

export type Difficulty = 'rookie' | 'classic' | 'mastermind' | 'daily';
export type ClueTool = 'eye' | 'loupe' | 'uv';
export type ClueEffectKind = 'KEY' | 'CLEARS' | 'POINTS' | 'BREAKS_ALIBI' | 'MOTIVE' | 'CLINCHER' | 'ARC';

export type SkillId =
  | 'loupe'
  | 'uv'
  | 'biscuit'
  | 'freeze'
  | 'herring'
  | 'curl'
  | 'steady'
  | 'hunch';

export type SkillTierNum = 0 | 1 | 2 | 3;

export interface LightPoolDef {
  x: number; // world px 0..3200
  y: number; // world px 0..1800
  radius: number; // normalized radius 0.05..0.5
  color: [number, number, number];
  intensity: number;
  flicker?: 'none' | 'candle' | 'neon' | 'disco';
}

export interface SpritePlacement {
  id: string;
  spriteKey: string; // relative path inside public/ e.g. cases/c01/items/c1_k_01.webp
  x: number; // world center x (0..3200)
  y: number; // world foot/center y (0..1800)
  scale: number; // world px height target (e.g. 110)
  depth: number; // 0 (far) .. 1 (near)
  rotation?: number; // radians
  tint?: [number, number, number];
  flipX?: boolean;
  tucked?: boolean;
  occluderRect?: Rect; // optional foreground plate clip occluding bottom/side
}

export interface ClueDef {
  id: string;
  name: string;
  tool: ClueTool;
  riddle: string;
  fact: string;
  effect: string; // e.g. KEY, CLEARS:a, POINTS:c, BREAKS_ALIBI:c, MOTIVE:d, CLINCHER:c, ARC
  required: boolean;
  quip: string;
  placement: SpritePlacement;
  uvMark?: {
    kind: 'handprint' | 'footprints' | 'sprinkles' | 'outline' | 'feather' | 'ink' | 'draft' | 'frost';
    color: string;
    points?: Vec2[];
  };
}

export interface RedHerringDef {
  id: string;
  name: string;
  quip: string;
  placement: SpritePlacement;
}

export interface WildGagDef {
  id: string;
  name: string;
  description: string;
  tapQuip: string;
  sfx: string;
  animKind: 'spin' | 'bounce' | 'freeze' | 'flip' | 'burp' | 'splash' | 'honk' | 'bonk';
  placement: SpritePlacement;
}

export interface InterrogationReply {
  label: string;
  response: string;
  bonusFact?: string;
  pointsToClueId?: string;
  isBonus: boolean;
}

export interface SuspectDef {
  id: string; // e.g. c1_s_a
  shortId: 'a' | 'b' | 'c' | 'd';
  name: string;
  role: string;
  alibi: string;
  tell: string;
  openingLine: string;
  replies: [InterrogationReply, InterrogationReply];
  wrongAccusationEnding: string;
  voice: { pitchHz: number; speed: number; timbre: 'saw' | 'square' | 'tri' | 'honk' };
  hiddenUntilClues?: string[]; // Case 6 Gus unlock
  placement: SpritePlacement;
  portraitKey: string;
}

export interface CaseDef {
  id: string; // c01..c06
  index: number; // 1..6
  title: string;
  setting: string;
  hook: string;
  premise: string;
  culpritId: string; // suspect id
  culpritMethod: string;
  culpritMotive: string;
  rightEnding: string;
  postCredits?: string;
  unlockStars: number;
  unlockAfterCaseId?: string;
  grantsSkill?: SkillId;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    bgTop: string;
    bgBottom: string;
    fogRgb: [number, number, number];
  };
  platePath: string;
  depthPath?: string;
  ambienceSlot: string;
  biomeInstrument: string;
  parTimeS: Record<Difficulty, number>;
  timeLimitS: Partial<Record<Difficulty, number>>;
  lights: LightPoolDef[];
  suspects: SuspectDef[];
  clues: ClueDef[];
  redHerrings: RedHerringDef[];
  wildGags: WildGagDef[];
  gusSpot?: {
    id: string;
    hint: string;
    cardNote: string;
    placement: SpritePlacement;
  };
  deductionHowOptions: { id: string; label: string; correct: boolean }[];
  deductionWhyOptions: { id: string; label: string; correct: boolean }[];
}

export interface SkillTierDef {
  cost: number;
  charges?: number;
  cooldownS?: number;
  durationS?: number;
  params: Record<string, number>;
  desc: string;
}

export interface SkillDef {
  id: SkillId;
  name: string;
  subtitle: string;
  kind: 'hold' | 'toggle' | 'active' | 'passive' | 'board';
  hotkey: string;
  unlockCaseIndex: number; // 1 = free from start
  freeTier1: boolean;
  icon: string;
  quips: string[];
  tiers: [SkillTierDef, SkillTierDef, SkillTierDef];
}

export interface DifficultyConfig {
  id: Difficulty;
  name: string;
  subtitle: string;
  clueDisplay: 'icon_name' | 'silhouette' | 'riddle';
  requiredClues: number;
  misclickScorePenalty: number;
  misclickTimePenaltyS: number;
  dizzyThreshold: number;
  dizzyDurationS: number;
  wrongAccusationFails: boolean;
  dpMultiplier: number;
  requiresHow: boolean;
  requiresWhy: boolean;
  collarHint: 'spotlight' | 'wanted' | 'decoys';
}

export type ChaosModifierId =
  | 'lights_out'
  | 'mirror_mix'
  | 'butterfingers'
  | 'disco_fever'
  | 'earthquake'
  | 'pigeon_patrol';

export interface DailyChallengeState {
  utcDate: string;
  caseId: string;
  modifier: ChaosModifierId;
  modifierName: string;
  modifierDesc: string;
  seed: number;
  slotOverrides: Record<string, { x: number; y: number }>;
}

export interface CaseProgress {
  solved: Partial<Record<Difficulty, boolean>>;
  stars: Partial<Record<Difficulty, 0 | 1 | 2 | 3>>;
  bestTimeMs: Partial<Record<Difficulty, number>>;
  gagsFound: string[];
  gusSpotted: boolean;
  badges: string[];
}

export interface SaveState {
  v: 1;
  rev: number;
  updatedAt: number;
  dpEarnedTotal: number;
  dpBonusGrants: number;
  consumableSpends: number;
  clout: number;
  skills: Record<SkillId, SkillTierNum>;
  cases: Record<string, CaseProgress>;
  trophies: string[];
  daily: {
    date: string | null;
    streak: number;
    lastPlayed: string | null;
    attemptsToday: number;
    bestScore: number;
  };
  tutorial: {
    done: boolean;
    beats: string[];
  };
  settings: {
    musicVol: number;
    sfxVol: number;
    muted: boolean;
    reducedMotion: boolean;
    loupeMode: 'hold' | 'toggle';
    difficulty: Difficulty;
    colorAssist: boolean;
  };
  stats: {
    playtimeS: number;
    sessions: number;
    firstSeen: number;
    misclicks: number;
    cluesFound: number;
    casesSolved: number;
  };
}
