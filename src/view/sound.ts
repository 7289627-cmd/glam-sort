import type { FxEvent } from '../core/types';
import { getBus, initBus, playBend, playMarimba, playNoiseSnap } from './synth';
import type { AudioBus } from './synth';

let muted = false;
let portalMuted = false;

export const setUserMuted = (m: boolean): void => {
  muted = m;
};
export const setPortalMuted = (m: boolean): void => {
  portalMuted = m;
};
export const isAudioMuted = (): boolean => muted || portalMuted;
export const unlockAudio = (): void => initBus();

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51] as const;
const jitter = (): number => 0.97 + Math.random() * 0.06;

function sfxTap(b: AudioBus, pair: boolean): void {
  const j = jitter();
  playNoiseSnap(b, { freq: pair ? 3600 : 2900, q: 2.2, dur: 0.016, gain: 0.14 });
  playBend(b, { f0: (pair ? 430 : 320) * j, f1: (pair ? 720 : 520) * j, dur: 0.075, gain: 0.2 });
  if (pair) playMarimba(b, { freq: 783.99 * j, dur: 0.18, gain: 0.15, delay: 0.02, bright: 0.9 });
}

function sfxPop(b: AudioBus, combo: number): void {
  const base = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, combo - 1))] ?? 523.25;
  // 3-tier Block-Blast stack: crisp high snap + punchy sub-thump + warm FM marimba chord
  playNoiseSnap(b, { freq: 4400, q: 1.8, dur: 0.022, gain: 0.16 });
  playBend(b, { f0: 140, f1: 44, dur: 0.15, gain: 0.34 });
  playMarimba(b, { freq: base, dur: 0.26, gain: 0.24, bright: 0.8 });
  playMarimba(b, { freq: base * 1.25, dur: 0.28, gain: 0.2, delay: 0.045, bright: 0.9 });
  playMarimba(b, { freq: base * 1.5, dur: 0.34, gain: 0.18, delay: 0.09, bright: 1.05 });
  if (combo >= 3) {
    [1046.5, 1318.51, 1567.98, 2093].forEach((freq, i) =>
      playMarimba(b, { freq, dur: 0.24, gain: 0.09, delay: 0.11 + i * 0.032, bright: 1.3 }),
    );
  }
}

function sfxShuffle(b: AudioBus): void {
  [0, 0.045, 0.09].forEach((delay, i) => {
    playNoiseSnap(b, { freq: 2400 + i * 450, q: 1.5, dur: 0.03, gain: 0.13, delay });
    playMarimba(b, { freq: 440 + i * 95, dur: 0.1, gain: 0.11, delay, bright: 0.5 });
  });
}

function sfxReveal(b: AudioBus): void {
  playNoiseSnap(b, { freq: 1800, q: 0.9, dur: 0.06, gain: 0.07 });
  playMarimba(b, { freq: 659.25, dur: 0.16, gain: 0.11, delay: 0.02, bright: 0.6 });
}

function sfxWin(b: AudioBus): void {
  [523.25, 659.25, 783.99, 987.77, 1046.5, 1567.98].forEach((freq, i) =>
    playMarimba(b, { freq, dur: 0.42, gain: 0.2, delay: i * 0.068, bright: 1.15 }),
  );
}

function sfxWarnOrFail(b: AudioBus, fail: boolean): void {
  if (!fail) {
    playMarimba(b, { freq: 392, dur: 0.12, gain: 0.16, bright: 0.4 });
    playMarimba(b, { freq: 392, dur: 0.12, gain: 0.16, delay: 0.11, bright: 0.4 });
    return;
  }
  [392, 329.63, 261.63].forEach((freq, i) =>
    playMarimba(b, { freq, dur: 0.28, gain: 0.18, delay: i * 0.11, bright: 0.35 }),
  );
}

export function playUiClick(): void {
  const b = getBus();
  if (isAudioMuted() || !b) return;
  playNoiseSnap(b, { freq: 3400, q: 2.5, dur: 0.012, gain: 0.1 });
  playBend(b, { f0: 540, f1: 720, dur: 0.045, gain: 0.12 });
}

const FX_PLAY: Readonly<Record<FxEvent['kind'], (b: AudioBus, ev: FxEvent) => void>> = {
  fly: (b, ev) => sfxTap(b, ev.kind === 'fly' && ev.pair),
  pop: (b, ev) => sfxPop(b, ev.kind === 'pop' ? ev.combo : 1),
  shuffle: (b) => sfxShuffle(b),
  reveal: (b) => sfxReveal(b),
  undo: (b) => playBend(b, { f0: 620, f1: 340, dur: 0.09, gain: 0.18 }),
  win: (b) => sfxWin(b),
  warn: (b) => sfxWarnOrFail(b, false),
  fail: (b) => sfxWarnOrFail(b, true),
};

export function playFxSound(ev: FxEvent): void {
  const b = getBus();
  if (!isAudioMuted() && b) FX_PLAY[ev.kind](b, ev);
}
