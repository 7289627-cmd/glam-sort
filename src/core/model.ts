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
const spend = (s: T.AppState, k: T.SkillId | null): T.AppState =>
  k === null ? s : { ...s, save: { ...s.save, charges: { ...s.save.charges, [k]: cap(s.save.charges[k] - 1) } } };
const addCh = (c: T.Charges, a: number, b: number): T.Charges => ({
  loupe: cap(c.loupe + a),
  uv: cap(c.uv + a),
  hound: cap(c.hound + b),
  flash: cap(c.flash + b),
});
const activeRun = (s: T.AppState): T.Run | null =>
  s.overlay === 'none' && s.screen.kind === 'run' ? s.screen.run : null;
function enterBeat(run: T.Run, ix: number): T.Run {
  const b = caseById(run.caseId).beats[ix];
  if (!b) return run;
  if (b.kind === 'coldOpen') return { ...run, beat: ix, play: { kind: 'coldOpen', panel: 0, t: 0 } };
  if (b.kind === 'accuse') return { ...run, beat: ix, play: { kind: 'accuse', focus: null } };
  if (b.kind === 'hunt') {
    const [h, seed] = startHunt(zonesFor(run.caseId), b, run.seed);
    const dark = run.daily !== null && dailyPlan(run.daily, []).remix === 'blackout';
    return { ...run, beat: ix, seed, play: { kind: 'hunt', hunt: dark ? { ...h, light: 'blacklight' } : h } };
  }
  if (b.kind === 'examine') {
    const [mini, seed] = startMini(b.test, run.seed);
    return { ...run, beat: ix, seed, play: { kind: 'examine', mini } };
  }
  const [lab, seed] = startLab(b.goal, b.moves, run.seed);
  return { ...run, beat: ix, seed, play: { kind: 'lab', lab } };
}
const advance = (s: T.AppState, run: T.Run, trait: string | null, fx: readonly T.Effect[]): T.Step =>
  withRun(
    s,
    enterBeat(
      { ...run, traits: trait !== null && !run.traits.includes(trait) ? [...run.traits, trait] : run.traits },
      run.beat + 1,
    ),
    fx,
  );
const nextDaily = (save: T.SaveState, day: string | null): T.SaveState['daily'] =>
  day === null
    ? save.daily
    : { day, streak: save.daily?.day === day ? save.daily.streak : (save.daily?.streak ?? 0) + 1 };
function solveSave(save: T.SaveState, run: T.Run, stars: T.Stars): T.SaveState {
  const prev = save.solved[run.caseId];
  const rec = {
    stars: prev && prev.stars > stars ? prev.stars : stars,
    best: prev ? Math.min(prev.best, Math.round(run.seconds)) : Math.round(run.seconds),
  };
  const b = stars === 3 || run.daily !== null ? 1 : 0;
  return {
    ...save,
    solved: { ...save.solved, [run.caseId]: rec },
    charges: prev ? addCh(save.charges, b, b) : addCh(save.charges, 1, 2),
    daily: nextDaily(save, run.daily),
  };
}
function tickPlay(s: T.AppState, run: T.Run, dt: number): T.Step {
  const r: T.Run = { ...run, seconds: run.seconds + dt };
  const p = r.play;
  if (p.kind === 'coldOpen') {
    const t = p.t + dt;
    if (t < COLD_DUR[p.panel]) return withRun(s, { ...r, play: { kind: 'coldOpen', panel: p.panel, t } });
    return p.panel === 2
      ? advance(s, r, null, sfx('page'))
      : withRun(s, { ...r, play: { kind: 'coldOpen', panel: p.panel === 0 ? 1 : 2, t: 0 } }, sfx('page'));
  }
  if (p.kind === 'hunt') return withRun(s, { ...r, play: { kind: 'hunt', hunt: tickHunt(p.hunt, dt) } });
  if (p.kind === 'examine') {
    const m = tickMini(p.mini, dt);
    return m === 'timeout'
      ? withRun(s, enterBeat({ ...r, seed: r.seed + 1 }, r.beat), sfx('miss'))
      : withRun(s, { ...r, play: { kind: 'examine', mini: m } });
  }
  return withRun(s, r);
}
function handleHunt(s: T.AppState, a: T.HuntAction): T.Step {
  const run = activeRun(s);
  if (run?.play.kind !== 'hunt') return stay(s);
  const res = stepHunt(run.play.hunt, zonesFor(run.caseId), s.save.charges, a);
  const ns = spend(s, res.spent);
  if (!res.done) return withRun(ns, { ...run, play: { kind: 'hunt', hunt: res.hunt } }, res.fx);
  const par = caseById(run.caseId).par * (run.daily !== null && dailyPlan(run.daily, []).remix === 'rush' ? 0.7 : 1);
  return advance(ns, { ...run, overPar: run.overPar || res.hunt.clock > par }, null, res.fx);
}
function stepActiveLab(s: T.AppState, run: T.Run, beat: Extract<T.Beat, { kind: 'lab' }>, a: T.LabAction): T.Step {
  if (run.play.kind !== 'lab') return stay(s);
  const res = stepLab(run.play.lab, beat.goal, s.save.charges, a);
  const [ns, fx] = [spend(s, res.spent), res.sfx !== null ? sfx(res.sfx) : []];
  return res.won
    ? advance(ns, run, beat.reveals.trait, fx)
    : withRun(
        ns,
        { ...run, play: res.failed ? { kind: 'labFailed', lab: res.lab } : { kind: 'lab', lab: res.lab } },
        fx,
      );
}
function handleLab(s: T.AppState, a: T.LabAction): T.Step {
  const run = activeRun(s);
  const beat = run ? caseById(run.caseId).beats[run.beat] : undefined;
  if (!run || beat?.kind !== 'lab') return stay(s);
  if (a.kind === 'retry' && run.play.kind === 'labFailed')
    return withRun(s, enterBeat({ ...run, seed: run.seed + 7 }, run.beat), sfx('tap'));
  return stepActiveLab(s, run, beat, a);
}
function handleMini(s: T.AppState, a: T.MiniAction): T.Step {
  const run = activeRun(s);
  const beat = run ? caseById(run.caseId).beats[run.beat] : undefined;
  if (run?.play.kind !== 'examine' || beat?.kind !== 'examine') return stay(s);
  const next = miniStep(run.play.mini, a);
  return next === 'cracked'
    ? advance(s, run, beat.reveals.trait, sfx('crack'))
    : withRun(s, { ...run, play: { kind: 'examine', mini: next } }, sfx('tap'));
}
function calcStars(run: T.Run): T.Stars {
  const p = (run.overPar ? 1 : 0) + (run.wrong > 0 ? 1 : 0);
  if (p === 0) return 3;
  return p === 1 ? 2 : 1;
}
function handleAccuse(s: T.AppState, who: T.SuspectIx, confirm: boolean): T.Step {
  const run = activeRun(s);
  if (run?.play.kind !== 'accuse') return stay(s);
  if (!confirm) return withRun(s, { ...run, play: { kind: 'accuse', focus: who } }, sfx('tap'));
  if (who !== caseById(run.caseId).culprit)
    return withRun(s, { ...run, wrong: run.wrong + 1, play: { kind: 'accuse', focus: null } }, sfx('wrong'));
  const stars = calcStars(run);
  return stay(
    {
      ...s,
      save: solveSave(s.save, run, stars),
      screen: { kind: 'result', caseId: run.caseId, stars, daily: run.daily !== null, rewardUsed: false },
    },
    [{ kind: 'sfx', sfx: 'busted' }, { kind: 'happy' }],
  );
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
function nextResult(s: T.AppState, res: Extract<T.Screen, { kind: 'result' }>): T.Step {
  const nextCase = CASES[(CASES.findIndex((c) => c.id === res.caseId) + 1) % CASES.length]?.id ?? 'manor';
  const ad = Object.keys(s.save.solved).length >= 2 && s.adCooldown <= 0 && !res.rewardUsed;
  const st = startRun({ ...s, adCooldown: ad ? AD_CD : s.adCooldown }, nextCase, null);
  return ad ? { state: st.state, fx: [...st.fx, { kind: 'ad', ad: { type: 'midgame' } }] } : st;
}
function handleNext(s: T.AppState, all: boolean): T.Step {
  if (s.screen.kind === 'result') return nextResult(s, s.screen);
  const run = activeRun(s);
  if (run?.play.kind !== 'coldOpen') return stay(s);
  if (all || run.play.panel === 2) return advance(s, run, null, sfx('page'));
  return withRun(s, { ...run, play: { kind: 'coldOpen', panel: run.play.panel === 0 ? 1 : 2, t: 0 } }, sfx('page'));
}
function handleReward(s: T.AppState, reward: T.Reward): T.Step {
  if (reward === 'charges' && s.screen.kind === 'result' && !s.screen.rewardUsed)
    return stay(
      {
        ...s,
        save: { ...s.save, charges: addCh(s.save.charges, 1, 1) },
        screen: { ...s.screen, rewardUsed: true },
        adCooldown: AD_CD,
      },
      sfx('skill'),
    );
  if (reward === 'moves' && s.screen.kind === 'run' && s.screen.run.play.kind === 'labFailed')
    return withRun(
      { ...s, adCooldown: AD_CD },
      { ...s.screen.run, play: { kind: 'lab', lab: { ...s.screen.run.play.lab, movesLeft: 5 } } },
      sfx('skill'),
    );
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
export function update(s: T.AppState, a: T.Action): T.Step {
  if (a.type === 'tick') {
    const b: T.AppState = { ...s, adCooldown: Math.max(0, s.adCooldown - a.dt) };
    return isLive(b) && b.screen.kind === 'run' ? tickPlay(b, b.screen.run, a.dt) : stay(b);
  }
  if (a.type === 'hunt') return handleHunt(s, a.a);
  if (a.type === 'lab') return handleLab(s, a.a);
  if (a.type === 'mini') return handleMini(s, a.a);
  if (a.type === 'accuse') return handleAccuse(s, a.who, a.confirm);
  return NAV[a.a.kind](s, a.a);
}
