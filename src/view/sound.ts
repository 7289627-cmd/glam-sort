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

type Note = Readonly<{ freq: number; dur: number; delay?: number; type?: OscillatorType; gain?: number }>;

function tone(n: Note): void {
  if (isAudioMuted() || !ctx) return;
  const now = ctx.currentTime + (n.delay ?? 0);
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = n.type ?? 'triangle';
  osc.frequency.setValueAtTime(n.freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(60, n.freq * 1.06), now + n.dur * 0.4);
  amp.gain.setValueAtTime(0.001, now);
  amp.gain.linearRampToValueAtTime(n.gain ?? 0.14, now + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.001, now + n.dur);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + n.dur + 0.02);
}

const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5] as const;

function playPop(combo: number): void {
  const base = SCALE[Math.min(SCALE.length - 1, Math.max(0, combo - 1))] ?? 523.25;
  tone({ freq: base, dur: 0.16, gain: 0.18 });
  tone({ freq: base * 1.25, dur: 0.18, delay: 0.055, gain: 0.16 });
  tone({ freq: base * 1.5, dur: 0.24, delay: 0.11, type: 'sine', gain: 0.14 });
}

const SOFT_KINDS = new Set<FxEvent['kind']>(['shuffle', 'undo', 'reveal']);
const CHIME_KINDS = new Set<FxEvent['kind']>(['unlock', 'freeze']);

function playAlert(fail: boolean): void {
  tone({ freq: 280, dur: 0.16, type: 'sawtooth', gain: 0.08 });
  if (fail) tone({ freq: 210, dur: 0.24, delay: 0.1, type: 'sawtooth', gain: 0.08 });
}

export function playFxSound(ev: FxEvent): void {
  if (ev.kind === 'fly') tone({ freq: 420, dur: 0.08, type: 'sine', gain: 0.12 });
  else if (ev.kind === 'pop') playPop(ev.combo);
  else if (ev.kind === 'win')
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => tone({ freq, dur: 0.28, delay: i * 0.08, gain: 0.16 }));
  else if (CHIME_KINDS.has(ev.kind)) {
    tone({ freq: 740, dur: 0.14, type: 'sine' });
    tone({ freq: 987, dur: 0.2, delay: 0.07, type: 'sine' });
  } else if (ev.kind === 'fail' || ev.kind === 'warn') playAlert(ev.kind === 'fail');
  else if (SOFT_KINDS.has(ev.kind)) tone({ freq: 540, dur: 0.09, type: 'sine', gain: 0.1 });
}
