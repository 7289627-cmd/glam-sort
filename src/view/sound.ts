import type { CgSave } from '../core/cg-types';
import type { FxEvent } from '../core/types';
import { wakeEngine, wakeOnLift, watchEngine, whenAwake } from './awake';
import { CLIPS, loadRaw, preloadAudio } from './clips';
import type { ClipId } from './clips';

export { preloadAudio };
type PlayOpts = Readonly<{ clip: ClipId; semi?: number; gain?: number; delay?: number }>;
const SEMI = (n: number): number => Math.pow(2, n / 12);
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21] as const;
/** The voice only says a word that is on the screen: SUPER! at 3 matches in a row, AMAZING! at 5. */
const VOICE: Readonly<Partial<Record<number, ClipId>>> = { 3: 'vo-super', 5: 'vo-amazing' };
const VO_COOLDOWN = 4;
/** Soft between stages, in the shop, on the map and behind cards. */
export type Music = 'off' | 'soft' | 'full';
const MUSIC_GAIN: Readonly<Record<Music, number>> = { off: 0, soft: 0.17, full: 0.24 };
let ctx: AudioContext | null = null;
let busIn: DynamicsCompressorNode | null = null;
let master: GainNode | null = null;
let bgmGain: GainNode | null = null;
let bgmNode: AudioBufferSourceNode | null = null;
let music: Music = 'off';
let activeVo: AudioBufferSourceNode | null = null;
let [muted, portalMuted, adMuted] = [false, false, false];
let [musicOff, effectsOff, unlocked] = [false, false, false];
let [musicAt, lastVoTime, iceTurn] = [0, -99, 1];
const asked = new Set<ClipId>();
const buffers = new Map<ClipId, AudioBuffer>();
export const isAudioMuted = (): boolean => muted || portalMuted || adMuted;
function syncMaster(): void {
  if (!master || !ctx) return;
  master.gain.setTargetAtTime(isAudioMuted() ? 0 : 0.92, ctx.currentTime, 0.025);
}
const musicGain = (): number => (musicOff ? 0 : MUSIC_GAIN[music]);
function duckBgm(sec: number, to = 0.03): void {
  if (!bgmGain || !ctx || musicGain() === 0) return;
  const now = ctx.currentTime;
  bgmGain.gain.cancelScheduledValues(now);
  bgmGain.gain.setTargetAtTime(to, now, 0.04);
  bgmGain.gain.setTargetAtTime(musicGain(), now + sec, 0.35);
}
function startBgmIfReady(): void {
  if (!unlocked || musicGain() === 0 || bgmNode || !ctx || !bgmGain || !busIn) return;
  const buf = buffers.get('bgm');
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.connect(bgmGain);
  src.start();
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
  amp.gain.value = o.gain ?? 0.72;
  src.connect(amp);
  amp.connect(busIn);
  src.start(ctx.currentTime + (o.delay ?? 0));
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
function sayCombo(combo: number): void {
  const clip = VOICE[combo];
  if (clip === undefined || effectsMuted() || !ctx || !busIn) return;
  const now = ctx.currentTime;
  const buf = buffers.get(clip);
  if (!buf || now - lastVoTime < VO_COOLDOWN) return;
  stopActiveVo();
  const src = ctx.createBufferSource();
  const amp = ctx.createGain();
  src.buffer = buf;
  amp.gain.value = 0.88;
  src.connect(amp);
  amp.connect(busIn);
  src.start(now + 0.12);
  activeVo = src;
  lastVoTime = now;
  duckBgm(1.0, 0.09);
}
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
function coldTap(): void {
  if (!ctx || !busIn || effectsMuted() || buffers.has('tap')) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  osc.frequency.setValueAtTime(960, now);
  osc.frequency.exponentialRampToValueAtTime(340, now + 0.03);
  gain.gain.setValueAtTime(0.11, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
  osc.connect(gain).connect(busIn);
  osc.start(now);
  osc.stop(now + 0.04);
}
function sfxTap(pair: boolean): void {
  coldTap();
  const jitter = (Math.random() - 0.5) * 0.7;
  play({ clip: 'tap', semi: (pair ? 3.5 : 0) + jitter, gain: 0.6 });
}
function sfxPop(combo: number): void {
  const step = PENTATONIC[Math.min(PENTATONIC.length - 3, Math.max(0, combo - 1))] ?? 0;
  play({ clip: 'pop', semi: Math.min(10, step * 0.5), gain: 0.68 });
  play({ clip: 'marimba-c5', semi: step, gain: 0.4 });
  play({ clip: 'marimba-c5', semi: PENTATONIC[Math.min(9, combo + 1)] ?? 12, gain: 0.32, delay: 0.045 });
  if (combo >= 3) play({ clip: 'sparkle', semi: Math.min(12, step), gain: 0.38, delay: 0.05 });
  sayCombo(combo);
}
const FX_PLAY: Readonly<Record<FxEvent['kind'], (ev: FxEvent) => void>> = {
  fly: (ev) => sfxTap(ev.kind === 'fly' && ev.pair),
  pop: (ev) => sfxPop(ev.kind === 'pop' ? ev.combo : 1),
  iceShatter: () => {
    iceTurn = 1 - iceTurn;
    play({ clip: iceTurn === 0 ? 'ice-1' : 'ice-2', gain: 0.85, delay: 0.08 });
  },
  magnet: () => play({ clip: 'magnet', gain: 0.6 }),
  mysteryReveal: () => play({ clip: 'sparkle', semi: 4, gain: 0.36 }),
  milestone: () => {
    play({ clip: 'sparkle', semi: 9, gain: 0.56 });
    play({ clip: 'marimba-c5', semi: 12, gain: 0.48, delay: 0.05 });
  },
  newBest: () => play({ clip: 'win', semi: 3, gain: 0.85 }),
  waveClear: () => {
    duckBgm(1.5);
    play({ clip: 'win', semi: 1, gain: 0.55 });
  },
  shuffle: () => play({ clip: 'shuffle', gain: 0.78 }),
  undo: () => play({ clip: 'undo', gain: 0.72 }),
  warn: () => play({ clip: 'warn', gain: 0.7 }),
  fail: () => play({ clip: 'fail', gain: 0.8 }),
};
export const playFxSound = (ev: FxEvent): void => {
  if (!isAudioMuted()) whenAwake(() => FX_PLAY[ev.kind](ev));
};
