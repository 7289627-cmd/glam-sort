import type { CgState, CgStepResult, CgTab } from './cg-types';
import { loadCgBoard } from './cg-stage';
const AD_COOLDOWN = 150;
const stay = (state: CgState): CgStepResult => ({ state, fx: [] });
export function handleNextStage(s: CgState): CgStepResult {
  if (!s.pendingClear) return stay(s);
  const nextStage = s.mode === 'daily' ? s.save.unlockedStage : s.spec.wave + 1;
  const fresh = loadCgBoard(s.save, {
    stage: nextStage,
    mode: 'journey',
    dayKey: s.today,
    seed: (s.seed + 7919) >>> 0,
  });
  const wantAd = s.spec.wave >= 2 && s.adCooldown <= 0;
  const carried: CgState = {
    ...fresh,
    charges: s.charges,
    score: s.mode === 'daily' ? 0 : s.score,
    runBestStart: s.runBestStart,
    beatBestThisRun: s.beatBestThisRun,
    tierIndex: s.mode === 'daily' ? 0 : s.tierIndex,
    adCooldown: wantAd ? AD_COOLDOWN : s.adCooldown,
  };
  return wantAd ? { state: carried, fx: [], ad: 'midgame' } : stay(carried);
}

export function switchTab(s: CgState, tab: CgTab): CgStepResult {
  if (tab === 'play' && s.pendingClear) return handleNextStage(s);
  if (s.modal.kind === 'revive' || s.adPlaying) return stay(s);
  if (s.modal.kind === 'gameover')
    return stay({
      ...loadCgBoard(s.save, { stage: s.save.unlockedStage, dayKey: s.today, mode: 'journey', seed: s.seed }),
      tab,
      adCooldown: s.adCooldown,
    });
  return stay({ ...s, tab, modal: { kind: 'none' } });
}
export function togglePause(s: CgState, kind: 'pause' | 'none'): CgStepResult {
  if (s.tab !== 'play' || s.adPlaying) return stay(s);
  if (s.modal.kind !== 'none' && s.modal.kind !== 'pause') return stay(s);
  return stay({ ...s, modal: { kind } });
}
