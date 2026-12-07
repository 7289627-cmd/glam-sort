import type { CaseProgress, SaveState, SkillId, SkillTierNum } from '../content/types';
import { ownedSkillCost } from './skills';
import type { PlatformSDK } from '../platform/sdk';

const SAVE_KEY = 'busted_save_v1';
const LEGACY_MIGRATED_KEY = 'busted_migrated_cg_v1';

export function createDefaultSave(): SaveState {
  const now = Date.now();
  return {
    v: 1,
    rev: 1,
    updatedAt: now,
    dpEarnedTotal: 0,
    dpBonusGrants: 0,
    consumableSpends: 0,
    clout: 0,
    skills: {
      loupe: 1,
      uv: 1,
      biscuit: 1,
      freeze: 0,
      herring: 0,
      curl: 0,
      steady: 0,
      hunch: 0,
    },
    cases: {},
    trophies: [],
    daily: {
      date: null,
      streak: 0,
      lastPlayed: null,
      attemptsToday: 0,
      bestScore: 0,
    },
    tutorial: {
      done: false,
      beats: [],
    },
    settings: {
      musicVol: 0.72,
      sfxVol: 0.9,
      muted: false,
      reducedMotion: typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
      loupeMode: 'hold',
      difficulty: 'rookie',
      colorAssist: false,
    },
    stats: {
      playtimeS: 0,
      sessions: 1,
      firstSeen: now,
      misclicks: 0,
      cluesFound: 0,
      casesSolved: 0,
    },
  };
}

/** Exploit-resistant derived DP balance: always consistent across cloud merges. */
export function getDpBalance(s: SaveState): number {
  return Math.max(0, s.dpEarnedTotal + s.dpBonusGrants - s.consumableSpends - ownedSkillCost(s.skills));
}

export function getTotalStars(s: SaveState): number {
  let total = 0;
  for (const c of Object.values(s.cases)) {
    const best = Math.max(0, c.stars.rookie ?? 0, c.stars.classic ?? 0, c.stars.mastermind ?? 0, c.stars.daily ?? 0);
    total += best;
  }
  return total;
}

export function getGusCount(s: SaveState): number {
  let count = 0;
  for (const [id, c] of Object.entries(s.cases)) {
    if (id !== 'c06' && c.gusSpotted) count++;
  }
  return count;
}

function unionStr(a: string[] = [], b: string[] = []): string[] {
  return Array.from(new Set([...a, ...b]));
}

function mergeCase(a?: CaseProgress, b?: CaseProgress): CaseProgress {
  if (!a) return structuredClone(b!);
  if (!b) return structuredClone(a);
  const diffs = ['rookie', 'classic', 'mastermind', 'daily'] as const;
  const solved: CaseProgress['solved'] = {};
  const stars: CaseProgress['stars'] = {};
  const bestTimeMs: CaseProgress['bestTimeMs'] = {};
  for (const d of diffs) {
    if (a.solved[d] || b.solved[d]) solved[d] = true;
    const ms = Math.max(a.stars[d] ?? 0, b.stars[d] ?? 0) as 0 | 1 | 2 | 3;
    if (ms > 0) stars[d] = ms;
    const ta = a.bestTimeMs[d];
    const tb = b.bestTimeMs[d];
    if (ta != null && tb != null) bestTimeMs[d] = Math.min(ta, tb);
    else if (ta != null) bestTimeMs[d] = ta;
    else if (tb != null) bestTimeMs[d] = tb;
  }
  return {
    solved,
    stars,
    bestTimeMs,
    gagsFound: unionStr(a.gagsFound, b.gagsFound),
    gusSpotted: Boolean(a.gusSpotted || b.gusSpotted),
    badges: unionStr(a.badges, b.badges),
  };
}

export function mergeSaves(a: SaveState, b: SaveState): SaveState {
  const newer = a.updatedAt >= b.updatedAt ? a : b;
  const out = structuredClone(newer);
  out.dpEarnedTotal = Math.max(a.dpEarnedTotal, b.dpEarnedTotal);
  out.dpBonusGrants = Math.max(a.dpBonusGrants, b.dpBonusGrants);
  out.consumableSpends = Math.max(a.consumableSpends, b.consumableSpends);
  out.clout = Math.max(a.clout, b.clout);

  const skillIds = Object.keys(createDefaultSave().skills) as SkillId[];
  for (const k of skillIds) {
    out.skills[k] = Math.max(a.skills[k] ?? 0, b.skills[k] ?? 0) as SkillTierNum;
  }

  const caseIds = unionStr(Object.keys(a.cases), Object.keys(b.cases));
  out.cases = {};
  for (const cid of caseIds) {
    out.cases[cid] = mergeCase(a.cases[cid], b.cases[cid]);
  }

  out.trophies = unionStr(a.trophies, b.trophies);
  out.tutorial = {
    done: Boolean(a.tutorial.done || b.tutorial.done),
    beats: unionStr(a.tutorial.beats, b.tutorial.beats),
  };

  if (a.daily.date === b.daily.date) {
    out.daily.attemptsToday = Math.max(a.daily.attemptsToday, b.daily.attemptsToday);
    out.daily.bestScore = Math.max(a.daily.bestScore, b.daily.bestScore);
    out.daily.streak = Math.max(a.daily.streak, b.daily.streak);
  }

  out.stats = {
    playtimeS: Math.max(a.stats.playtimeS, b.stats.playtimeS),
    sessions: Math.max(a.stats.sessions, b.stats.sessions),
    firstSeen: Math.min(a.stats.firstSeen, b.stats.firstSeen),
    misclicks: Math.max(a.stats.misclicks, b.stats.misclicks),
    cluesFound: Math.max(a.stats.cluesFound, b.stats.cluesFound),
    casesSolved: Math.max(a.stats.casesSolved, b.stats.casesSolved),
  };
  out.rev = Math.max(a.rev, b.rev) + 1;
  out.updatedAt = Date.now();
  return out;
}

function safeParse(raw: string | null): SaveState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.v === 1) {
      return mergeSaves(createDefaultSave(), parsed as SaveState);
    }
  } catch {}
  return null;
}

export class SaveManager {
  public state: SaveState;
  private sdk: PlatformSDK;

  constructor(sdk: PlatformSDK) {
    this.sdk = sdk;
    this.state = this.load();
  }

  public load(): SaveState {
    const primary = safeParse(this.sdk.dataGet(SAVE_KEY));
    let merged = primary ?? createDefaultSave();

    // One-time migration of legacy localStorage save into CrazyGames Data module
    if (this.sdk.live) {
      try {
        if (!localStorage.getItem(LEGACY_MIGRATED_KEY)) {
          const legacy = safeParse(localStorage.getItem(SAVE_KEY));
          if (legacy) merged = mergeSaves(merged, legacy);
          localStorage.setItem(LEGACY_MIGRATED_KEY, '1');
        }
      } catch {}
    }

    merged.stats.sessions += 1;
    this.state = merged;
    return merged;
  }

  public syncOnAuth(): void {
    const cloud = safeParse(this.sdk.dataGet(SAVE_KEY));
    if (cloud) {
      this.state = mergeSaves(this.state, cloud);
      this.flush();
    }
  }

  public flush(): void {
    this.state.updatedAt = Date.now();
    try {
      this.sdk.dataSet(SAVE_KEY, JSON.stringify(this.state));
    } catch {}
  }
}
