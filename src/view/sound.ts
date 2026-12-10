import type { FxEvent } from '../core/types';

const CLIPS = [
  'tap',
  'pop',
  'sparkle',
  'shuffle',
  'undo',
  'click',
  'warn',
  'win',
  'fail',
  'marimba-c5',
  'bgm',
  'vo-great',
  'vo-super',
  'vo-awesome',
  'vo-amazing',
] as const;

type ClipId = (typeof CLIPS)[number];
type PlayOpts = Readonly<{ clip: ClipId; semi?: number; gain?: number; delay?: number }>;

const SEMI = (n: number): number => Math.pow(2, n / 12);
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16] as const;
const PREPPY_VOS: readonly ClipId[] = ['vo-great', 'vo-super', 'vo-awesome', 'vo-amazing'];
const VO_COOLDOWN = 8.0;

let ctx: AudioContext | null = null;
let busIn: DynamicsCompressorNode | null = null;
let master: GainNode | null = null;
let bgmGain: GainNode | null = null;
let bgmNode: AudioBufferSourceNode | null = null;
let activeVo: AudioBufferSourceNode | null = null;
let muted = false;
let portalMuted = false;
let adMuted = false;
let bgmWanted = false;
let loadingStarted = false;
let lastVoTime = -99;
let voCursor = 0;

const rawCache = new Map<ClipId, Promise<ArrayBuffer | null>>();
const buffers = new Map<ClipId, AudioBuffer>();

export const isAudioMuted = (): boolean => muted || portalMuted || adMuted;

function syncMaster(): void {
  if (!master || !ctx) return;
  master.gain.setTargetAtTime(isAudioMuted() ? 0 : 0.92, ctx.currentTime, 0.025);
}

function duckBgm(sec: number): void {
  if (!bgmGain || !ctx || !bgmWanted) return;
  const now = ctx.currentTime;
  bgmGain.gain.cancelScheduledValues(now);
  bgmGain.gain.setTargetAtTime(0.09, now, 0.04);
  bgmGain.gain.setTargetAtTime(0.24, now + sec, 0.35);
}

function startBgmIfReady(): void {
  if (!bgmWanted || bgmNode || !ctx || !bgmGain || !busIn) return;
  const buf = buffers.get('bgm');
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.connect(bgmGain);
  src.start();
  bgmNode = src;
  bgmGain.gain.setTargetAtTime(0.24, ctx.currentTime, 0.4);
}

function stopBgm(): void {
  if (!bgmNode) return;
  try {
    bgmNode.stop();
  } catch {
    // Already stopped
  }
  bgmNode.disconnect();
  bgmNode = null;
}

function loadRaw(id: ClipId): Promise<ArrayBuffer | null> {
  const hit = rawCache.get(id);
  if (hit) return hit;
  const p = fetch(`./audio/${id}.mp3`)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .catch(() => null);
  rawCache.set(id, p);
  return p;
}

export function preloadAudio(): void {
  for (const id of CLIPS) void loadRaw(id);
}

async function decodeClip(c: AudioContext, id: ClipId): Promise<void> {
  try {
    const ab = await loadRaw(id);
    if (!ab) return;
    buffers.set(id, await c.decodeAudioData(ab.slice(0)));
    if (id === 'bgm') startBgmIfReady();
  } catch {
    // Ignore decode failures in headless/offline contexts
  }
}

export function unlockAudio(): void {
  if (!ctx && typeof AudioContext !== 'undefined') {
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
    if (!loadingStarted) {
      loadingStarted = true;
      for (const id of CLIPS) void decodeClip(ctx, id);
    }
  }
  if (ctx?.state === 'suspended') void ctx.resume();
  syncMaster();
  startBgmIfReady();
}

export function setBgmActive(on: boolean): void {
  bgmWanted = on;
  if (on) startBgmIfReady();
  else stopBgm();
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

function play(o: PlayOpts): void {
  if (isAudioMuted() || !ctx || !busIn) return;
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

function nextVoBuffer(): AudioBuffer | undefined {
  const clip = PREPPY_VOS[voCursor % PREPPY_VOS.length] ?? 'vo-awesome';
  voCursor += 1;
  return buffers.get(clip);
}

function playPreppyVoice(force: boolean, delay = 0.1): void {
  if (isAudioMuted() || !ctx || !busIn) return;
  const now = ctx.currentTime;
  if (!force && now - lastVoTime < VO_COOLDOWN) return;
  const buf = nextVoBuffer();
  if (!buf) return;
  stopActiveVo();
  const src = ctx.createBufferSource();
  const amp = ctx.createGain();
  src.buffer = buf;
  amp.gain.value = 0.88;
  src.connect(amp);
  amp.connect(busIn);
  src.start(now + delay);
  activeVo = src;
  lastVoTime = now;
  duckBgm(1.0);
}

export function playUiClick(): void {
  play({ clip: 'click', gain: 0.65 });
}

function sfxTap(pair: boolean): void {
  const jitter = (Math.random() - 0.5) * 0.7;
  play({ clip: 'tap', semi: (pair ? 3.5 : 0) + jitter, gain: 0.8 });
  if (pair) play({ clip: 'sparkle', semi: 3, gain: 0.34, delay: 0.02 });
}

function sfxPop(combo: number): void {
  const step = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, combo - 1))] ?? 0;
  play({ clip: 'pop', semi: Math.min(10, step * 0.5), gain: 0.84 });
  play({ clip: 'marimba-c5', semi: step, gain: 0.4 });
  play({ clip: 'marimba-c5', semi: step + 4, gain: 0.32, delay: 0.045 });
  if (combo >= 2) play({ clip: 'sparkle', semi: Math.min(12, step), gain: 0.38, delay: 0.05 });
  if (combo === 3 || combo === 5 || combo === 8) playPreppyVoice(false, 0.12);
}

const FX_PLAY: Readonly<Record<FxEvent['kind'], (ev: FxEvent) => void>> = {
  fly: (ev) => sfxTap(ev.kind === 'fly' && ev.pair),
  pop: (ev) => sfxPop(ev.kind === 'pop' ? ev.combo : 1),
  iceShatter: () => {
    play({ clip: 'sparkle', semi: 10, gain: 0.56 });
    play({ clip: 'marimba-c5', semi: 14, gain: 0.4, delay: 0.03 });
  },
  mysteryReveal: () => play({ clip: 'sparkle', semi: 4, gain: 0.36 }),
  milestone: () => {
    play({ clip: 'sparkle', semi: 9, gain: 0.56 });
    play({ clip: 'marimba-c5', semi: 12, gain: 0.48, delay: 0.05 });
    playPreppyVoice(false, 0.14);
  },
  newBest: () => {
    play({ clip: 'win', semi: 3, gain: 0.85 });
    playPreppyVoice(true, 0.18);
  },
  waveClear: () => {
    play({ clip: 'win', semi: 1, gain: 0.78 });
    playPreppyVoice(true, 0.16);
  },
  shuffle: () => play({ clip: 'shuffle', gain: 0.78 }),
  undo: () => play({ clip: 'undo', gain: 0.72 }),
  warn: () => play({ clip: 'warn', gain: 0.7 }),
  fail: () => play({ clip: 'fail', gain: 0.8 }),
};
export const playFxSound = (ev: FxEvent): void => {
  if (!isAudioMuted()) FX_PLAY[ev.kind](ev);
};
