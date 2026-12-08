import type { FxEvent } from '../core/types';

let ctx: AudioContext | null = null;
let muted = false;
let portalMuted = false;

export const setUserMuted = (m: boolean): void => {
  muted = m;
};
export const setPortalMuted = (m: boolean): void => {
  portalMuted = m;
};
export const isAudioMuted = (): boolean => muted || portalMuted;

export function unlockAudio(): void {
  if (!ctx && typeof AudioContext !== 'undefined') ctx = new AudioContext();
  if (ctx?.state === 'suspended') void ctx.resume();
}

type Note = Readonly<{
  freq: number;
  endFreq?: number;
  dur: number;
  delay?: number;
  type?: OscillatorType;
  gain?: number;
}>;

function tone(n: Note): void {
  if (isAudioMuted() || !ctx) return;
  const now = ctx.currentTime + (n.delay ?? 0);
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = n.type ?? 'triangle';
  osc.frequency.setValueAtTime(n.freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, n.endFreq ?? n.freq * 1.05), now + n.dur * 0.55);
  amp.gain.setValueAtTime(0.001, now);
  amp.gain.linearRampToValueAtTime(n.gain ?? 0.14, now + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.001, now + n.dur);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + n.dur + 0.02);
}

const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66] as const;

function playPop(combo: number): void {
  const base = SCALE[Math.min(SCALE.length - 1, Math.max(0, combo - 1))] ?? 523.25;
  // Punchy Block-Blast sub-bass thump
  tone({ freq: 135, endFreq: 48, dur: 0.15, type: 'sine', gain: 0.24 });
  // Rising marimba & sparkle triad
  tone({ freq: base, dur: 0.16, gain: 0.18 });
  tone({ freq: base * 1.25, dur: 0.18, delay: 0.045, gain: 0.16 });
  tone({ freq: base * 1.5, dur: 0.26, delay: 0.09, type: 'sine', gain: 0.15 });
  if (combo >= 3) tone({ freq: base * 2, dur: 0.24, delay: 0.12, type: 'sine', gain: 0.11 });
}

function playTap(pair: boolean): void {
  tone({ freq: pair ? 587 : 440, endFreq: pair ? 740 : 510, dur: 0.085, type: 'sine', gain: 0.14 });
  if (pair) tone({ freq: 880, dur: 0.1, delay: 0.03, type: 'triangle', gain: 0.09 });
}

function playAlert(fail: boolean): void {
  tone({ freq: 270, endFreq: 190, dur: 0.16, type: 'sawtooth', gain: 0.08 });
  if (fail) tone({ freq: 200, endFreq: 130, dur: 0.26, delay: 0.1, type: 'sawtooth', gain: 0.09 });
}

export function playFxSound(ev: FxEvent): void {
  if (ev.kind === 'fly') playTap(ev.pair);
  else if (ev.kind === 'pop') playPop(ev.combo);
  else if (ev.kind === 'win') {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) =>
      tone({ freq, dur: 0.28, delay: i * 0.075, gain: 0.16 }),
    );
  } else if (ev.kind === 'reveal') {
    tone({ freq: 698, endFreq: 880, dur: 0.13, type: 'sine', gain: 0.09 });
  } else if (ev.kind === 'fail' || ev.kind === 'warn') playAlert(ev.kind === 'fail');
  else tone({ freq: 520, endFreq: 660, dur: 0.1, type: 'sine', gain: 0.11 });
}
