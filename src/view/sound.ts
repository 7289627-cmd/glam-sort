import type { FxEvent } from '../core/types';
import { whenAwake } from './awake';
import { blip, clock, duckBgm, isAudioMuted, isLoaded, play, say } from './mixer';
import { lineFor, mayTalk, talked } from './voice';
import type { Spoken } from './voice';

export { preloadAudio } from './clips';
export * from './mixer';
export { setScene } from './voice';

const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21] as const;
let iceTurn = 1;

/** What the voice says is on the screen in the same moment. */
function speak(ev: Spoken, delay?: number): void {
  const line = lineFor(ev);
  if (line && mayTalk(ev, clock()) && say(line.clip, delay)) talked(clock());
}
/** A new piece in the boutique. */
export const playBought = (ev: Spoken): void =>
  whenAwake(() => {
    sfxMilestone();
    speak(ev, 0.3);
  });
/** The stars of the win card, one after another: three rising notes that fit the win tune. */
export function playStar(index: number, delay: number): void {
  whenAwake(() => {
    play({ clip: 'marimba-c5', semi: [1, 5, 8][index] ?? 8, gain: 0.95, delay });
    if (index === 2) play({ clip: 'sparkle', semi: 1, gain: 0.45, delay });
  });
}
export function playUiClick(): void {
  whenAwake(() => play({ clip: 'click', gain: 0.65 }));
}
/** A tile that cannot be taken yet. Softer and lower than the warning for a full tray. */
export const playNo = (): void => whenAwake(() => play({ clip: 'warn', semi: -4, gain: 0.3 }));

/** The second of a kind sounds higher than the first. */
function sfxTap(nth: number): void {
  if (!isLoaded('tap')) blip();
  const jitter = (Math.random() - 0.5) * 0.7;
  play({ clip: 'tap', semi: (nth === 2 ? 3.5 : 0) + jitter, gain: 0.6 });
}
function sfxPop(combo: number): void {
  const step = PENTATONIC[Math.min(PENTATONIC.length - 3, Math.max(0, combo - 1))] ?? 0;
  play({ clip: 'pop', semi: Math.min(10, step * 0.5), gain: 0.68 });
  play({ clip: 'marimba-c5', semi: step, gain: 0.4 });
  play({ clip: 'marimba-c5', semi: PENTATONIC[Math.min(9, combo + 1)] ?? 12, gain: 0.32, delay: 0.045 });
  if (combo >= 3) play({ clip: 'sparkle', semi: Math.min(12, step), gain: 0.38, delay: 0.05 });
}
function sfxMilestone(): void {
  play({ clip: 'sparkle', semi: 9, gain: 0.56 });
  play({ clip: 'marimba-c5', semi: 12, gain: 0.48, delay: 0.05 });
}
const FX_PLAY: Readonly<Record<FxEvent['kind'], (ev: FxEvent) => void>> = {
  fly: (ev) => sfxTap(ev.kind === 'fly' ? ev.nth : 1),
  pop: (ev) => {
    sfxPop(ev.kind === 'pop' ? ev.combo : 1);
    speak(ev);
  },
  iceShatter: () => {
    iceTurn = 1 - iceTurn;
    play({ clip: iceTurn === 0 ? 'ice-1' : 'ice-2', gain: 0.85, delay: 0.08 });
  },
  magnet: () => play({ clip: 'magnet', gain: 0.6 }),
  mysteryReveal: () => play({ clip: 'sparkle', semi: 4, gain: 0.36 }),
  milestone: sfxMilestone,
  newBest: (ev) => {
    play({ clip: 'win', semi: 3, gain: 0.85 });
    speak(ev);
  },
  waveClear: (ev) => {
    duckBgm(1.5);
    play({ clip: 'win', semi: 1, gain: 0.55 });
    speak(ev, 0.2);
  },
  shuffle: () => play({ clip: 'shuffle', gain: 0.78 }),
  undo: () => play({ clip: 'undo', gain: 0.72 }),
  warn: () => play({ clip: 'warn', gain: 0.7 }),
  fail: () => play({ clip: 'fail', gain: 0.8 }),
};
export const playFxSound = (ev: FxEvent): void => {
  if (!isAudioMuted()) whenAwake(() => FX_PLAY[ev.kind](ev));
};
