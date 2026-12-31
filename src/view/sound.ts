import type { CgSave } from '../core/cg-types';
import type { FxEvent } from '../core/types';
import { wakeEngine, wakeOnLift, watchEngine, whenAwake } from './awake';
import { CLIPS, leadOf, loadRaw, preloadAudio } from './clips';
import type { ClipId } from './clips';
import { COMBO_LINE, nextTake } from './voice';
import type { Line } from './voice';

export { preloadAudio };
type PlayOpts = Readonly<{ clip: ClipId; semi?: number; gain?: number; delay?: number }>;
const SEMI = (n: number): number => Math.pow(2, n / 12);
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21] as const;
/** Soft between stages, in the shop, on the map and behind cards. */
export type Music = 'off' | 'soft' | 'full';
const MUSIC_GAIN: Readonly<Record<Music, number>> = { off: 0, soft: 0.5, full: 0.7 };
/** Under a voice or a win tune the music goes down to this part of itself. */
const DUCKED = 0.45;
/** 32 bars at 112 beats a minute. The file is a little longer at both ends, because an mp3 begins and ends in silence. */
const LOOP = { start: 0.25, length: 68.5714 };
let ctx: AudioContext | null = null;
let busIn: DynamicsCompressorNode | null = null;
let master: GainNode | null = null;
let bgmGain: GainNode | null = null;
let bgmNode: AudioBufferSourceNode | null = null;
let music: Music = 'off';
let activeVo: AudioBufferSourceNode | null = null;
let [muted, portalMuted, adMuted] = [false, false, false];
let [musicOff, effectsOff, unlocked] = [false, false, false];
let [musicAt, iceTurn] = [0, 1];
const asked = new Set<ClipId>();
const buffers = new Map<ClipId, AudioBuffer>();
export const isAudioMuted = (): boolean => muted || portalMuted || adMuted;
function syncMaster(): void {
  if (!master || !ctx) return;
  master.gain.setTargetAtTime(isAudioMuted() ? 0 : 0.92, ctx.currentTime, 0.025);
}
const musicGain = (): number => (musicOff ? 0 : MUSIC_GAIN[music]);
function duckBgm(sec: number): void {
  if (!bgmGain || !ctx || effectsMuted() || musicGain() === 0) return;
  const now = ctx.currentTime;
  bgmGain.gain.cancelScheduledValues(now);
  bgmGain.gain.setTargetAtTime(musicGain() * DUCKED, now, 0.04);
  bgmGain.gain.setTargetAtTime(musicGain(), now + sec, 0.35);
}
function startBgmIfReady(): void {
  if (!unlocked || musicGain() === 0 || bgmNode || !ctx || !bgmGain || !busIn) return;
  const buf = buffers.get('bgm');
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.loopStart = LOOP.start;
  src.loopEnd = LOOP.start + LOOP.length;
  src.connect(bgmGain);
  src.start(0, LOOP.start);
  bgmNode = src;
  bgmGain.gain.setTargetAtTime(musicGain(), ctx.currentTime, 0.4);
}
export function setMix(save: CgSave): void {
  musicOff = save.musicOff;
  effectsOff = save.effectsOff;
  if (effectsOff) stopActiveVo();
  setUserMuted(save.muted);
  setMusic(music);
}
async function decodeClip(c: AudioContext, id: ClipId): Promise<void> {
  if (asked.has(id)) return;
  asked.add(id);
  try {
    const ab = await loadRaw(id);
    if (ab) buffers.set(id, await c.decodeAudioData(ab.slice(0)));
    if (id === 'bgm') startBgmIfReady();
  } catch {
    // Ignore decode failures in headless/offline contexts
  }
  // A download that was cut off is tried again with a later tap.
  if (!buffers.has(id)) setTimeout(() => asked.delete(id), 4000);
}
// Making the player is slow. Called early, the first tap is answered sooner. Nothing is heard before unlockAudio.
export function prepareAudio(clips: readonly ClipId[] = CLIPS): Promise<unknown> {
  if (!ctx) {
    if (typeof AudioContext === 'undefined') return Promise.resolve();
    ctx = new AudioContext();
    busIn = ctx.createDynamicsCompressor();
    busIn.threshold.value = -12;
    busIn.ratio.value = 5;
    master = ctx.createGain();
    master.gain.value = isAudioMuted() ? 0 : 0.92;
    bgmGain = ctx.createGain();
    bgmGain.gain.value = 0.001;
    bgmGain.connect(busIn);
    busIn.connect(master);
    master.connect(ctx.destination);
    watchEngine(ctx);
  }
  const c = ctx;
  return Promise.all(clips.map((id) => decodeClip(c, id)));
}
export function unlockAudio(): void {
  unlocked = true;
  void prepareAudio();
  wakeEngine();
  syncMaster();
  startBgmIfReady();
}
export const keepAudioAwake = (): void => wakeOnLift(unlockAudio, () => unlocked);
export function setMusic(level: Music): void {
  music = level;
  const gain = musicGain();
  if (gain === musicAt) return;
  musicAt = gain;
  startBgmIfReady();
  if (!bgmGain || !ctx) return;
  bgmGain.gain.cancelScheduledValues(ctx.currentTime);
  bgmGain.gain.setTargetAtTime(gain, ctx.currentTime, gain === 0 ? 0.12 : 0.3);
}
export const setUserMuted = (m: boolean): void => {
  muted = m;
  syncMaster();
};
export const setPortalMuted = (m: boolean): void => {
  portalMuted = m;
  syncMaster();
};
export const setAdMuted = (m: boolean): void => {
  adMuted = m;
  syncMaster();
};
const effectsMuted = (): boolean => !unlocked || effectsOff || isAudioMuted();
function play(o: PlayOpts): void {
  if (effectsMuted() || !ctx || !busIn) return;
  const buf = buffers.get(o.clip);
  if (!buf) return;
  const src = ctx.createBufferSource();
  const amp = ctx.createGain();
  src.buffer = buf;
  src.playbackRate.value = SEMI(o.semi ?? 0);
  amp.gain.value = o.gain ?? 1;
  src.connect(amp);
  amp.connect(busIn);
  src.start(ctx.currentTime + (o.delay ?? 0), leadOf(buf));
}
function stopActiveVo(): void {
  if (!activeVo) return;
  try {
    activeVo.stop();
  } catch {
    // Already ended
  }
  activeVo = null;
}
/** What she says is on the screen in the same moment. */
function say(line: Line | undefined, delay = 0.2): void {
  if (line === undefined || effectsMuted() || !ctx || !busIn) return;
  const clip = nextTake(line, ctx.currentTime);
  const buf = clip === null ? undefined : buffers.get(clip);
  if (!buf) return;
  stopActiveVo();
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(busIn);
  src.start(ctx.currentTime + delay);
  activeVo = src;
  duckBgm(delay + 1.1);
}
/** A new piece in the boutique: the bell of the shop door, and a word. */
export const playBought = (): void =>
  whenAwake(() => {
    play({ clip: 'buy' });
    say('chic', 0.45);
  });
/** The stars of the win card, one after another: C, E and G, on top of the win tune in C. */
export function playStar(index: number, delay: number): void {
  whenAwake(() => {
    play({ clip: 'marimba-c5', semi: [0, 4, 7][index] ?? 7, gain: 0.5, delay });
    if (index === 2) play({ clip: 'sparkle', gain: 0.8, delay });
  });
}
export function playUiClick(): void {
  whenAwake(() => play({ clip: 'click' }));
}
/** Until its file is there, a tap is a small tone of our own, on the same note. */
function coldTap(semi: number, delay: number): void {
  if (!ctx || !busIn || effectsMuted()) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const at = ctx.currentTime + delay;
  osc.frequency.setValueAtTime(400 * SEMI(semi), at);
  osc.frequency.exponentialRampToValueAtTime(784 * SEMI(semi), at + 0.02);
  gain.gain.setValueAtTime(0.11, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.035);
  osc.connect(gain).connect(busIn);
  osc.start(at);
  osc.stop(at + 0.04);
}
function tapNote(semi: number, gain: number, delay = 0): void {
  if (buffers.has('tap')) play({ clip: 'tap', semi, gain, delay });
  else coldTap(semi, delay);
}
/** A tile that cannot be taken yet: the tap itself, twice and falling, C and G. */
export const playNo = (): void =>
  whenAwake(() => {
    tapNote(-7, 0.7);
    tapNote(-12, 0.7, 0.07);
  });
/** Three of a kind climb G, C, E, in the key of the music, and the match answers on C. The third is under the match. */
const TAP_NOTES = [0, 5, 9] as const;
/** Never twice exactly the same, but always in tune. */
const about = (n: number, by: number): number => n + (Math.random() - 0.5) * by;
const sfxTap = (nth: number): void =>
  tapNote(about(TAP_NOTES[nth - 1] ?? 0, 0.2), (nth === 3 ? 0.7 : 1) * about(0.95, 0.1));
function sfxPop(combo: number): void {
  const step = PENTATONIC[Math.min(PENTATONIC.length - 3, Math.max(0, combo - 1))] ?? 0;
  // The pop is a C and stays one. Only the notes on top of it climb.
  play({ clip: 'pop' });
  play({ clip: 'marimba-c5', semi: step, gain: 0.3 });
  play({ clip: 'marimba-c5', semi: PENTATONIC[Math.min(9, combo + 1)] ?? 12, gain: 0.22, delay: 0.045 });
  if (combo >= 3) play({ clip: 'sparkle', gain: 0.6, delay: 0.05 });
  say(COMBO_LINE[combo]);
}
const FX_PLAY: Readonly<Record<FxEvent['kind'], (ev: FxEvent) => void>> = {
  fly: (ev) => sfxTap(ev.kind === 'fly' ? ev.nth : 1),
  pop: (ev) => sfxPop(ev.kind === 'pop' ? ev.combo : 1),
  iceShatter: () => {
    iceTurn = 1 - iceTurn;
    play({ clip: iceTurn === 0 ? 'ice-1' : 'ice-2', gain: 0.5, delay: 0.08 });
  },
  magnet: () => play({ clip: 'magnet', gain: 0.4 }),
  mysteryReveal: () => play({ clip: 'sparkle', gain: 0.6 }),
  milestone: () => {
    play({ clip: 'sparkle' });
    play({ clip: 'marimba-c5', semi: 12, gain: 0.35, delay: 0.05 });
  },
  // Higher and shorter than a cleared stage, which it is not.
  newBest: () => play({ clip: 'win', semi: 7, gain: 0.7 }),
  waveClear: () => {
    duckBgm(2.2);
    play({ clip: 'win' });
    say('glamorous', 0.2);
  },
  shuffle: () => play({ clip: 'shuffle' }),
  undo: () => play({ clip: 'undo' }),
  warn: () => play({ clip: 'warn' }),
  fail: () => play({ clip: 'fail' }),
};
export const playFxSound = (ev: FxEvent): void => {
  if (!isAudioMuted()) whenAwake(() => FX_PLAY[ev.kind](ev));
};
