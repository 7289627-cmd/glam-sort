import { shuffle } from './daily';
import type { Charges, ClueZone, Effect, HuntAction, HuntState, LensState, Need, Tap, Vec2 } from './types';

export const ASPECT = 16 / 9;
export const FOCUS = 0.55;
export const MAG = 2.5;
export type HitCtx = Readonly<{ lens: LensState; dark: boolean }>;
export type HuntOut = Readonly<{
  hunt: HuntState;
  spent: 'hound' | 'flash' | null;
  done: boolean;
  fx: readonly Effect[];
}>;
const reachable = (need: Need, lens: LensState['kind'], inLens: boolean, dark: boolean): boolean =>
  need === 'eye' ? !dark || inLens : need === lens && inLens;
function ellipseDist(z: ClueZone, p: Vec2, tap: Tap, mag: number): number {
  const [[x, y, rx, ry], s] = [z.hit, tap.slop / mag];
  return Math.hypot(
    (p.x - (x + tap.shift.x * (z.z - FOCUS))) / (rx + s),
    (p.y - (y + tap.shift.y * (z.z - FOCUS))) / (ry + s * ASPECT),
  );
}
function probePoint(tap: Tap, lens: LensState): Readonly<{ inLens: boolean; p: Vec2; mag: number }> {
  if (lens.kind === 'off') return { inLens: false, p: tap.at, mag: 1 };
  const inLens = Math.hypot(tap.at.x - lens.at.x, (tap.at.y - lens.at.y) / ASPECT) <= tap.lensR;
  if (lens.kind === 'loupe' && inLens)
    return {
      inLens: true,
      p: { x: lens.at.x + (tap.at.x - lens.at.x) / MAG, y: lens.at.y + (tap.at.y - lens.at.y) / MAG },
      mag: MAG,
    };
  return { inLens, p: tap.at, mag: 1 };
}
export function hitZone(zones: readonly ClueZone[], open: readonly string[], tap: Tap, ctx: HitCtx): ClueZone | null {
  const { inLens, p, mag } = probePoint(tap, ctx.lens);
  let [best, bestD]: [ClueZone | null, number] = [null, 1];
  for (const z of zones) {
    if (!open.includes(z.id) || !reachable(z.need, ctx.lens.kind, inLens, ctx.dark)) continue;
    const d = ellipseDist(z, p, tap, mag);
    if (d <= bestD) [best, bestD] = [z, d];
  }
  return best;
}
export function startHunt(
  zones: readonly ClueZone[],
  spec: Readonly<{ light: 'day' | 'blacklight'; pick: number; must: string }>,
  seed: number,
): readonly [HuntState, number] {
  const pool = zones.filter(
    (z) => (spec.light === 'blacklight' ? z.need === 'uv' : z.need !== 'uv') && z.id !== spec.must,
  );
  const [mixed, nextSeed] = shuffle(pool, seed);
  const targets = [spec.must, ...mixed.slice(0, Math.max(0, spec.pick - 1)).map((z) => z.id)];
  return [
    {
      light: spec.light,
      targets,
      found: [],
      lens: { kind: 'off' },
      boost: { kind: 'none' },
      clock: 0,
      fumble: 0,
      misses: [],
    },
    nextSeed,
  ];
}
export const openTargets = (h: HuntState): readonly string[] => h.targets.filter((id) => !h.found.includes(id));
export function registerMiss(h: HuntState): HuntState {
  const recent = [...h.misses.filter((t) => h.clock - t <= 2), h.clock];
  return { ...h, misses: recent.length >= 3 ? [] : recent, fumble: recent.length >= 3 ? 1.4 : h.fumble };
}
export function tickHunt(h: HuntState, dt: number): HuntState {
  const [clock, fumble] = [h.boost.kind === 'flash' ? h.clock : h.clock + dt, Math.max(0, h.fumble - dt)];
  if (h.boost.kind === 'none') return { ...h, clock, fumble };
  const left = h.boost.left - dt;
  return { ...h, clock, fumble, boost: left <= 0 ? { kind: 'none' } : { ...h.boost, left } };
}
export function triggerHuntSkill(h: HuntState, skill: 'hound' | 'flash'): HuntState | null {
  const target = openTargets(h)[0];
  return target === undefined
    ? null
    : { ...h, boost: skill === 'flash' ? { kind: 'flash', left: 8 } : { kind: 'hound', target, left: 6 } };
}
export function stepHunt(h: HuntState, zones: readonly ClueZone[], charges: Charges, a: HuntAction): HuntOut {
  if (a.kind === 'lens')
    return { hunt: { ...h, lens: a.lens }, spent: null, done: false, fx: [{ kind: 'sfx', sfx: 'lens' }] };
  if (a.kind === 'skill') {
    if (charges[a.skill] <= 0) return { hunt: h, spent: null, done: false, fx: [{ kind: 'sfx', sfx: 'miss' }] };
    const next = triggerHuntSkill(h, a.skill);
    return next
      ? { hunt: next, spent: a.skill, done: false, fx: [{ kind: 'sfx', sfx: 'skill' }] }
      : { hunt: h, spent: null, done: false, fx: [] };
  }
  if (h.fumble > 0) return { hunt: h, spent: null, done: false, fx: [] };
  const hit = hitZone(zones, openTargets(h), a.tap, { lens: h.lens, dark: h.light === 'blacklight' });
  if (!hit) return { hunt: registerMiss(h), spent: null, done: false, fx: [{ kind: 'sfx', sfx: 'miss' }] };
  const found = [...h.found, hit.id];
  const fx: Effect[] = [
    { kind: 'sfx', sfx: hit.kind === 'exhibit' ? 'exhibit' : 'find' },
    { kind: 'found', zone: hit.id },
  ];
  return { hunt: { ...h, found, misses: [] }, spent: null, done: found.length >= h.targets.length, fx };
}
