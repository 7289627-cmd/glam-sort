import { DAILY_LAYOUT, dailyLayout } from './cg-layouts';
import type { CgMode, CgState, CgStepResult, CgTab } from './cg-types';
import { again, carry, loadCgBoard, tryAgain } from './cg-stage';
import type { LayoutDef } from './layouts';
import { tierIndexForScore } from './meta';
const AD_COOLDOWN = 150;
/** No ad comes by itself before this stage is cleared. First a player should like the game. */
const FIRST_AD_AFTER = 5;
const stay = (state: CgState): CgStepResult => ({ state, fx: [] });

// A board still in play with moves, points or won boosters on it, so replacing it would cost the player something.
const inProgress = (b: CgState): boolean =>
  !b.pendingClear && b.modal.kind !== 'gameover' && b.tray.length + b.cleared + b.score + b.tierIndex > 0;
const waiting = (s: CgState, mode: CgMode): CgState | null =>
  [s, s.parked].find((b) => b?.mode === mode && inProgress(b)) ?? null;
const park = (b: CgState | null): CgState | null => b && { ...b, parked: null };

// Back to a board as it was left. Each board keeps its own charges; the bank they draw on is shared.
function resume(s: CgState, board: CgState): CgState {
  const [now, then] = [s.save.bonus, board.save.bonus];
  const beaten = s.save.bestScore > board.save.bestScore;
  return {
    ...board,
    save: s.save,
    tab: 'play',
    today: s.today,
    modal: board.modal.kind === 'pause' ? { kind: 'none' } : board.modal,
    charges: {
      undo: board.charges.undo + now.undo - then.undo,
      magnet: board.charges.magnet + now.magnet - then.magnet,
      shuffle: board.charges.shuffle + now.shuffle - then.shuffle,
    },
    runBestStart: beaten ? s.save.bestScore : board.runBestStart,
    beatBestThisRun: board.beatBestThisRun && !beaten,
    adPlaying: s.adPlaying,
    adCooldown: s.adCooldown,
    parked: park(waiting(s, board.mode === 'daily' ? 'journey' : 'daily')),
  };
}

// After a loss the score starts again but the rewards it earned are kept, so they must not be paid a second time.
const paidAhead = (b: CgState | null): number => (b && b.tierIndex > tierIndexForScore(b.score) ? b.tierIndex : 0);

export function startStage(s: CgState, wanted: number): CgStepResult {
  const stage = Math.max(1, Math.min(s.save.unlockedStage, wanted));
  const board = waiting(s, 'journey');
  if (board?.spec.wave === stage) return stay(resume(s, board));
  const fresh = loadCgBoard(s.save, { stage, mode: 'journey', dayKey: s.today, seed: (s.seed + 3571) >>> 0 });
  return stay({
    ...carry(fresh, s.charges, paidAhead(s.mode === 'journey' ? s : s.parked)),
    adCooldown: s.adCooldown,
    parked: park(waiting(s, 'daily')),
  });
}

/** The picture behind PLAY DAILY. A daily begun before the pictures changed is played to its end on the old one. */
export function dailyPicture(s: CgState): LayoutDef {
  const board = waiting(s, 'daily');
  return board?.dayKey === s.today && board.spec.layoutId === DAILY_LAYOUT.id ? DAILY_LAYOUT : dailyLayout(s.today);
}

export function startDaily(s: CgState, dayKey: string): CgStepResult {
  const board = waiting(s, 'daily');
  if (board?.dayKey === dayKey) return stay({ ...resume(s, board), today: dayKey });
  return stay({
    ...carry(loadCgBoard(s.save, { stage: 1, mode: 'daily', dayKey, seed: s.seed }), s.charges, 0),
    adCooldown: s.adCooldown,
    parked: park(waiting(s, 'journey')),
  });
}

function advance(s: CgState): CgStepResult {
  const nextStage = s.mode === 'daily' ? s.save.unlockedStage : s.spec.wave + 1;
  const fresh = loadCgBoard(s.save, {
    stage: nextStage,
    mode: 'journey',
    dayKey: s.today,
    seed: (s.seed + 7919) >>> 0,
  });
  const wantAd = s.spec.wave >= FIRST_AD_AFTER && s.adCooldown <= 0;
  const carried: CgState = {
    ...carry(fresh, s.charges, s.mode === 'daily' ? 0 : s.tierIndex),
    score: s.mode === 'daily' ? 0 : s.score,
    stageFrom: s.mode === 'daily' ? 0 : s.score,
    runBestStart: s.runBestStart,
    beatBestThisRun: s.beatBestThisRun,
    adCooldown: wantAd ? AD_COOLDOWN : s.adCooldown,
    parked: s.parked,
  };
  return wantAd ? { state: carried, fx: [], ad: 'midgame' } : stay(carried);
}

/** The stage that PLAY opens from the shop. */
export function stageAhead(s: CgState): number {
  const journey = waiting(s, 'journey');
  if (journey) return journey.spec.wave;
  if (s.mode === 'daily') return s.save.unlockedStage;
  return s.spec.wave + Number(s.pendingClear);
}

export function handleNextStage(s: CgState): CgStepResult {
  if (!s.pendingClear) return stay(s);
  const journey = waiting(s, 'journey');
  return journey ? stay(resume(s, journey)) : advance(s);
}

// The stage that is waiting, or else the highest one, with the daily kept if it is still being played.
function toJourney(s: CgState): CgState {
  const journey = waiting(s, 'journey');
  if (journey) return resume(s, journey);
  const stage = s.save.unlockedStage;
  return {
    ...tryAgain(loadCgBoard(s.save, { stage, dayKey: s.today, mode: 'journey', seed: s.seed }), s),
    adCooldown: s.adCooldown,
    parked: park(waiting(s, 'daily')),
  };
}

// A lost daily waits as a new try, so the scores that paid for boosters in it do not pay again.
function leaveLost(s: CgState): CgState {
  const next = toJourney(s);
  if (s.mode !== 'daily') return next;
  const retry = again(s);
  return { ...next, parked: inProgress(retry) ? park(retry) : null };
}

export function switchTab(s: CgState, tab: CgTab): CgStepResult {
  if (tab === 'play' && s.pendingClear) return handleNextStage(s);
  if (s.modal.kind === 'revive' || s.adPlaying) return stay(s);
  if (s.modal.kind === 'gameover') return stay({ ...leaveLost(s), tab });
  // PLAY always means the stages. The daily has its own button.
  if (tab === 'play' && s.mode === 'daily') return stay(toJourney(s));
  return stay({ ...s, tab, modal: { kind: 'none' } });
}
export function togglePause(s: CgState, kind: 'pause' | 'none'): CgStepResult {
  if (s.adPlaying) return stay(s);
  if (s.modal.kind !== 'none' && s.modal.kind !== 'pause') return stay(s);
  return stay({ ...s, modal: { kind } });
}
