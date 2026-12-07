import { caseById, CASES, zonesFor } from '../content/cases';
import { dailyPlan, fnv1a } from './daily';
import { startHunt, stepHunt, tickHunt } from './hunt';
import { startLab, stepLab } from './lab';
import { miniStep, startMini, tickMini } from './mini';
import type * as T from './types';

const COLD_DUR: readonly [number, number, number] = [4, 4, 4.5];
const AD_CD = 180;

export const init = (save: T.SaveState): T.AppState => ({
  save,
  screen: { kind: 'title' },
  overlay: 'none',
  adCooldown: AD_CD,
});
export const isLive = (s: T.AppState): boolean =>
  s.overlay === 'none' && s.screen.kind === 'run' && s.screen.run.play.kind !== 'labFailed';

const stay = (state: T.AppState, fx: readonly T.Effect[] = []): T.Step => ({ state, fx });
const withRun = (s: T.AppState, run: T.Run, fx: readonly T.Effect[] = []): T.Step => ({
  state: { ...s, screen: { kind: 'run', run } },
  fx,
});
const sfx = (id: T.Sfx): readonly T.Effect[] => [{ kind: 'sfx', sfx: id }];
const cap = (n: number): number => Math.min(99, Math.max(0, n));
const maybeSpend = (s: T.AppState, k: T.SkillId | null): T.AppState =>
  k === null ? s : { ...s, save: { ...s.save, charges: { ...s.save.charges, [k]: cap(s.save.charges[k] - 1) } } };
const addCharges = (c: T.Charges, a: number, b: number): T.Charges => ({
  loupe: cap(c.loupe + a),
  uv: cap(c.uv + a),
  hound: cap(c.hound + b),
  flash: cap(c.flash + b),
});

function enterHuntBeat(run: T.Run, ix: number, beat: Extract<T.Beat, { kind: 'hunt' }>): T.Run {
  const [h, seed] = startHunt(zonesFor(run.caseId), beat, run.seed);
  const dark = run.daily !== null && dailyPlan(run.daily, []).remix === 'blackout';
  return { ...run, beat: ix, seed, play: { kind: 'hunt', hunt: dark ? { ...h, light: 'blacklight' } : h } };
}

function enterBeat(run: T.Run, ix: number): T.Run {
  const beat = caseById(run.caseId).beats[ix];
  if (!beat) return run;
  switch (beat.kind) {
    case 'coldOpen':
      return { ...run, beat: ix, play: { kind: 'coldOpen', panel: 0, t: 0 } };
    case 'hunt':
      return enterHuntBeat(run, ix, beat);
    case 'examine': {
      const [mini, seed] = startMini(beat.test, run.seed);
      return { ...run, beat: ix, seed, play: { kind: 'examine', mini } };
    }
    case 'lab': {
      const [lab, seed] = startLab(beat.goal, beat.moves, run.seed);
      return { ...run, beat: ix, seed, play: { kind: 'lab', lab } };
    }
    case 'accuse':
      return { ...run, beat: ix, play: { kind: 'accuse', focus: null } };
  }
}

function advance(s: T.AppState, run: T.Run, trait: string | null, fx: readonly T.Effect[]): T.Step {
  const traits = trait !== null && !run.traits.includes(trait) ? [...run.traits, trait] : run.traits;
  return withRun(s, enterBeat({ ...run, traits }, run.beat + 1), fx);
}
function solveCharges(save: T.SaveState, run: T.Run, stars: T.Stars): T.Charges {
  if (!save.solved[run.caseId]) return addCharges(save.charges, 1, 2);
  return stars === 3 || run.daily !== null ? addCharges(save.charges, 1, 1) : save.charges;
}
function nextDaily(save: T.SaveState, day: string | null): T.SaveState['daily'] {
  if (day === null) return save.daily;
  return { day, streak: save.daily?.day === day ? save.daily.streak : (save.daily?.streak ?? 0) + 1 };
}
function applySolveSave(save: T.SaveState, run: T.Run, stars: T.Stars): T.SaveState {
  const prev = save.solved[run.caseId];
  const best = prev ? Math.min(prev.best, Math.round(run.seconds)) : Math.round(run.seconds);
  const bestStars: T.Stars = prev && prev.stars > stars ? prev.stars : stars;
  const solved = { ...save.solved, [run.caseId]: { stars: bestStars, best } };
  return { ...save, solved, charges: solveCharges(save, run, stars), daily: nextDaily(save, run.daily) };
}
function stepCold(s: T.AppState, run: T.Run, panel: 0 | 1 | 2, t: number): T.Step {
  if (t < COLD_DUR[panel]) return withRun(s, { ...run, play: { kind: 'coldOpen', panel, t } });
  if (panel === 2) return advance(s, run, null, sfx('page'));
  const next: 0 | 1 | 2 = panel === 0 ? 1 : 2;
  return withRun(s, { ...run, play: { kind: 'coldOpen', panel: next, t: 0 } }, sfx('page'));
}

function tickPlay(s: T.AppState, run: T.Run, dt: number): T.Step {
  const timed: T.Run = { ...run, seconds: run.seconds + dt };
  switch (run.play.kind) {
    case 'coldOpen':
      return stepCold(s, timed, run.play.panel, run.play.t + dt);
    case 'hunt':
      return withRun(s, { ...timed, play: { kind: 'hunt', hunt: tickHunt(run.play.hunt, dt) } });
    case 'examine': {
      const res = tickMini(run.play.mini, dt);
      return res === 'timeout'
        ? withRun(s, enterBeat({ ...timed, seed: timed.seed + 1 }, timed.beat), sfx('miss'))
        : withRun(s, { ...timed, play: { kind: 'examine', mini: res } });
    }
    case 'lab':
    case 'labFailed':
    case 'accuse':
      return withRun(s, timed);
  }
}

function parLimit(run: T.Run): number {
  const base = caseById(run.caseId).par;
  return run.daily !== null && dailyPlan(run.daily, []).remix === 'rush' ? base * 0.7 : base;
}

function handleHunt(s: T.AppState, a: T.HuntAction): T.Step {
  if (s.overlay !== 'none' || s.screen.kind !== 'run' || s.screen.run.play.kind !== 'hunt') return stay(s);
  const { run } = s.screen;
  const res = stepHunt(s.screen.run.play.hunt, zonesFor(run.caseId), s.save.charges, a);
  const nextS = maybeSpend(s, res.spent);
  if (!res.done) return withRun(nextS, { ...run, play: { kind: 'hunt', hunt: res.hunt } }, res.fx);
  return advance(nextS, { ...run, overPar: run.overPar || res.hunt.clock > parLimit(run) }, null, res.fx);
}

function runLabStep(s: T.AppState, run: T.Run, beat: Extract<T.Beat, { kind: 'lab' }>, a: T.LabAction): T.Step {
  if (run.play.kind !== 'lab') return stay(s);
  const res = stepLab(run.play.lab, beat.goal, s.save.charges, a);
  const nextS = maybeSpend(s, res.spent);
  const fx = res.sfx !== null ? sfx(res.sfx) : [];
  if (res.won) return advance(nextS, run, beat.reveals.trait, fx);
  const play: T.Play = res.failed ? { kind: 'labFailed', lab: res.lab } : { kind: 'lab', lab: res.lab };
  return withRun(nextS, { ...run, play }, fx);
}

function handleLab(s: T.AppState, a: T.LabAction): T.Step {
  if (s.overlay !== 'none' || s.screen.kind !== 'run') return stay(s);
  const { run } = s.screen;
  const beat = caseById(run.caseId).beats[run.beat];
  if (beat?.kind !== 'lab') return stay(s);
  if (a.kind === 'retry' && run.play.kind === 'labFailed') {
    return withRun(s, enterBeat({ ...run, seed: run.seed + 7 }, run.beat), sfx('tap'));
  }
  return runLabStep(s, run, beat, a);
}

function handleMini(s: T.AppState, a: T.MiniAction): T.Step {
  if (s.overlay !== 'none' || s.screen.kind !== 'run') return stay(s);
  const { run } = s.screen;
  const beat = caseById(run.caseId).beats[run.beat];
  if (run.play.kind !== 'examine' || beat?.kind !== 'examine') return stay(s);
  const next = miniStep(run.play.mini, a);
  return next === 'cracked'
    ? advance(s, run, beat.reveals.trait, sfx('crack'))
    : withRun(s, { ...run, play: { kind: 'examine', mini: next } }, sfx('tap'));
}

function calcStars(run: T.Run): T.Stars {
  const pen = (run.overPar ? 1 : 0) + (run.wrong > 0 ? 1 : 0);
  if (pen === 0) return 3;
  return pen === 1 ? 2 : 1;
}

function handleAccuse(s: T.AppState, who: T.SuspectIx, confirm: boolean): T.Step {
  if (s.overlay !== 'none' || s.screen.kind !== 'run' || s.screen.run.play.kind !== 'accuse') return stay(s);
  const { run } = s.screen;
  if (!confirm) return withRun(s, { ...run, play: { kind: 'accuse', focus: who } }, sfx('tap'));
  if (who !== caseById(run.caseId).culprit) {
    return withRun(s, { ...run, wrong: run.wrong + 1, play: { kind: 'accuse', focus: null } }, sfx('wrong'));
  }
  const stars = calcStars(run);
  const screen = { kind: 'result', caseId: run.caseId, stars, daily: run.daily !== null, rewardUsed: false } as const;
  return stay({ ...s, save: applySolveSave(s.save, run, stars), screen }, [
    { kind: 'sfx', sfx: 'busted' },
    { kind: 'happy' },
  ]);
}

function startRun(s: T.AppState, caseId: T.CaseId, day: string | null): T.Step {
  const seed = day !== null ? dailyPlan(day, [caseId]).seed : fnv1a(`case:${caseId}`);
  const blank: T.Run = {
    caseId,
    daily: day,
    seed,
    beat: 0,
    play: { kind: 'coldOpen', panel: 0, t: 0 },
    traits: [],
    wrong: 0,
    overPar: false,
    seconds: 0,
  };
  return withRun({ ...s, overlay: 'none' }, enterBeat(blank, day !== null ? 1 : 0), sfx('page'));
}

function nextFromResult(s: T.AppState, res: Extract<T.AppState['screen'], { kind: 'result' }>): T.Step {
  const ix = CASES.findIndex((c) => c.id === res.caseId);
  const nextCase = CASES[(ix + 1) % CASES.length]?.id ?? 'manor';
  const showAd = Object.keys(s.save.solved).length >= 2 && s.adCooldown <= 0 && !res.rewardUsed;
  const started = startRun({ ...s, adCooldown: showAd ? AD_CD : s.adCooldown }, nextCase, null);
  return showAd ? { state: started.state, fx: [...started.fx, { kind: 'ad', ad: { type: 'midgame' } }] } : started;
}
function handleNext(s: T.AppState, all: boolean): T.Step {
  if (s.screen.kind === 'result') return nextFromResult(s, s.screen);
  if (s.screen.kind !== 'run' || s.screen.run.play.kind !== 'coldOpen') return stay(s);
  const { run } = s.screen;
  if (all || s.screen.run.play.panel === 2) return advance(s, run, null, sfx('page'));
  const next: 0 | 1 | 2 = s.screen.run.play.panel === 0 ? 1 : 2;
  return withRun(s, { ...run, play: { kind: 'coldOpen', panel: next, t: 0 } }, sfx('page'));
}
function handleReward(s: T.AppState, reward: T.Reward): T.Step {
  if (reward === 'charges' && s.screen.kind === 'result' && !s.screen.rewardUsed) {
    const save = { ...s.save, charges: addCharges(s.save.charges, 1, 1) };
    return stay({ ...s, save, screen: { ...s.screen, rewardUsed: true }, adCooldown: AD_CD }, sfx('skill'));
  }
  if (reward === 'moves' && s.screen.kind === 'run' && s.screen.run.play.kind === 'labFailed') {
    const lab = { ...s.screen.run.play.lab, movesLeft: 5 };
    return withRun({ ...s, adCooldown: AD_CD }, { ...s.screen.run, play: { kind: 'lab', lab } }, sfx('skill'));
  }
  return stay(s);
}
const NAV: Readonly<Record<T.NavAction['kind'], (s: T.AppState, a: T.NavAction) => T.Step>> = {
  start: (s, a) => (a.kind === 'start' ? startRun(s, a.caseId, a.day) : stay(s)),
  next: (s, a) => (a.kind === 'next' ? handleNext(s, a.all) : stay(s)),
  title: (s) => stay({ ...s, screen: { kind: 'title' }, overlay: 'none' }, sfx('tap')),
  pause: (s, a) =>
    a.kind === 'pause' && s.overlay !== 'ad' ? stay({ ...s, overlay: a.on ? 'pause' : 'none' }, sfx('tap')) : stay(s),
  ad: (s, a) => (a.kind === 'ad' ? stay({ ...s, overlay: a.playing ? 'ad' : 'none' }) : stay(s)),
  reward: (s, a) => (a.kind === 'reward' ? handleReward(s, a.reward) : stay(s)),
};
function handleTick(s: T.AppState, dt: number): T.Step {
  const base: T.AppState = { ...s, adCooldown: Math.max(0, s.adCooldown - dt) };
  return isLive(base) && base.screen.kind === 'run' ? tickPlay(base, base.screen.run, dt) : stay(base);
}

export function update(s: T.AppState, a: T.Action): T.Step {
  switch (a.type) {
    case 'tick':
      return handleTick(s, a.dt);
    case 'hunt':
      return handleHunt(s, a.a);
    case 'lab':
      return handleLab(s, a.a);
    case 'mini':
      return handleMini(s, a.a);
    case 'accuse':
      return handleAccuse(s, a.who, a.confirm);
    case 'nav':
      return NAV[a.a.kind](s, a.a);
  }
}
