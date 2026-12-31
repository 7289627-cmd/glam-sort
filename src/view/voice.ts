import type { CgState, CgFxEvent } from '../core/cg-types';
import { hardness } from '../core/cg-hard';
import { SAYS } from './voice-lines';
import type { Line, Moment } from './voice-lines';

/*
 * Two ladies cheer, and the stage decides who: the bright one on odd stages, the warm one on even stages and in the
 * daily. They only say what stands on the screen in big letters at that moment, so the game is the same with the
 * sound off. They speak at good moments only, never at a mistake or a loss.
 */
export type Spoken = CgFxEvent;
/** Seconds since the last words before a call in a row of matches may come. The rare moments never have to wait. */
const REST: Readonly<Partial<Record<Moment, number>>> = { three: 6, five: 6, seven: 2.5 };

let who: keyof typeof SAYS = 'bright';
let hard = false;
let lastAt = -99;
/** What is left of each list. A word comes again only when all the others were heard. */
const left = new Map<string, readonly Line[]>();
const latest = new Map<string, Line>();
const given = new WeakMap<Spoken, Line>();

/** Whose turn it is, and whether the stage is hard. Told before the events of a move are shown and heard. */
export function setScene(s: CgState): void {
  who = s.mode === 'journey' && s.spec.wave % 2 === 1 ? 'bright' : 'warm';
  hard = hardness(s.spec.wave, s.mode) !== null;
}

/** The first two matches in a row are only shown. */
export const quietWord = (combo: number): string => (combo >= 2 ? 'CHIC!' : 'CUTE!');

function comboMoment({ combo, last }: Extract<Spoken, { kind: 'pop' }>): Moment | undefined {
  if (last === true) return 'final';
  if (combo >= 7) return 'seven';
  if (combo >= 5) return 'five';
  return combo >= 3 ? 'three' : undefined;
}
function momentOf(ev: Spoken): Moment | undefined {
  if (ev.kind === 'pop') return comboMoment(ev);
  if (ev.kind === 'waveClear') return hard ? 'hard' : 'clear';
  if (ev.kind === 'newBest') return 'best';
  return ev.kind === 'upgrade' ? 'bought' : undefined;
}

function next(moment: Moment): Line | undefined {
  const [key, all] = [`${who} ${moment}`, SAYS[who][moment]];
  const rest = left.get(key) ?? [];
  const others = all.length > 1 ? all.filter((l) => l !== latest.get(key)) : all;
  const from = rest.length > 0 ? rest : others;
  const line = from[Math.floor(Math.random() * from.length)];
  if (!line) return undefined;
  latest.set(key, line);
  const after = from.filter((l) => l !== line);
  left.set(key, after);
  return line;
}

/** The words for this event, or nothing if it has none. Asked twice, for the eye and for the ear, it answers the same. */
export function lineFor(ev: Spoken): Line | undefined {
  const known = given.get(ev);
  if (known) return known;
  const moment = momentOf(ev);
  const line = moment === undefined ? undefined : next(moment);
  if (line) given.set(ev, line);
  return line;
}
export const mayTalk = (ev: Spoken, now: number): boolean => now - lastAt >= (REST[momentOf(ev) ?? 'final'] ?? 0);
export const talked = (now: number): void => {
  lastAt = now;
};
