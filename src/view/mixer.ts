import type { CgSave } from '../core/cg-types';
import { wakeEngine, wakeOnLift, watchEngine } from './awake';
import { CLIPS, leadOf, loadRaw, preloadAudio } from './clips';
import type { ClipId } from './clips';

export { preloadAudio };
type PlayOpts = Readonly<{ clip: ClipId; semi?: number; gain?: number; delay?: number }>;
const SEMI = (n: number): number => Math.pow(2, n / 12);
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
let musicAt = 0;
/** Until when the music is down for a voice or a win tune. */
let duckedTill = 0;
const asked = new Set<ClipId>();
const buffers = new Map<ClipId, AudioBuffer>();
export const isAudioMuted = (): boolean => muted || portalMuted || adMuted;
function syncMaster(): void {
  if (!master || !ctx) return;
  master.gain.setTargetAtTime(isAudioMuted() ? 0 : 0.92, ctx.currentTime, 0.025);
}
const musicGain = (): number => (musicOff ? 0 : MUSIC_GAIN[music]);
export function duckBgm(sec: number, to = 0.03): void {
  if (!bgmGain || !ctx || effectsMuted() || musicGain() === 0) return;
  const now = ctx.currentTime;
  if (now + sec < duckedTill) return;
  duckedTill = now + sec;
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
  if (m) stopActiveVo();
  syncMaster();
};
export const setPortalMuted = (m: boolean): void => {
  portalMuted = m;
  syncMaster();
};
export const setAdMuted = (m: boolean): void => {
  adMuted = m;
  // The end of a line must not come after the ad.
  if (m) stopActiveVo();
  syncMaster();
};
const effectsMuted = (): boolean => !unlocked || effectsOff || isAudioMuted();
export function play(o: PlayOpts): void {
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
/** One voice at a time: a new word takes the place of the last one. The music makes room for as long as it lasts. */
export function say(clip: ClipId, delay = 0.12): boolean {
  const buf = buffers.get(clip);
  if (!buf || effectsMuted() || !ctx || !busIn) return false;
  stopActiveVo();
  const src = ctx.createBufferSource();
  const amp = ctx.createGain();
  src.buffer = buf;
  amp.gain.value = 0.88;
  src.connect(amp);
  amp.connect(busIn);
  src.start(ctx.currentTime + delay, leadOf(buf));
  activeVo = src;
  duckBgm(delay + buf.duration, 0.09);
  return true;
}
export const clock = (): number => ctx?.currentTime ?? 0;
/** Until its file is there, a tap is a short blip of our own. */
export function blip(): void {
  if (!ctx || !busIn || effectsMuted()) return;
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
export const isLoaded = (id: ClipId): boolean => buffers.has(id);
