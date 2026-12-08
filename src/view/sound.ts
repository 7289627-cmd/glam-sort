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
  'vo-sweet',
  'vo-good',
  'vo-great',
  'vo-amazing',
  'vo-fever',
  'vo-win',
] as const;

type ClipId = (typeof CLIPS)[number];
type PlayOpts = Readonly<{ clip: ClipId; semi?: number; gain?: number; delay?: number }>;

const SEMI = (n: number): number => Math.pow(2, n / 12);
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16] as const;
const VO_BY_COMBO: readonly ClipId[] = ['vo-sweet', 'vo-good', 'vo-great', 'vo-amazing', 'vo-fever'];

let ctx: AudioContext | null = null;
let busIn: DynamicsCompressorNode | null = null;
let master: GainNode | null = null;
let bgmGain: GainNode | null = null;
let bgmNode: AudioBufferSourceNode | null = null;
let activeVo: AudioBufferSourceNode | null = null;
let muted = false;
let portalMuted = false;
let bgmWanted = false;
let loadingStarted = false;
let lastVoTime = 0;

const rawCache = new Map<ClipId, Promise<ArrayBuffer | null>>();
const buffers = new Map<ClipId, AudioBuffer>();

export const isAudioMuted = (): boolean => muted || portalMuted;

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

function playVoice(clip: ClipId, delay = 0.08): void {
  if (isAudioMuted() || !ctx || !busIn) return;
  const buf = buffers.get(clip);
  if (!buf) return;
  const now = ctx.currentTime;
  if (activeVo) {
    try {
      activeVo.stop();
    } catch {
      // Already ended
    }
  }
  const src = ctx.createBufferSource();
  const amp = ctx.createGain();
  src.buffer = buf;
  amp.gain.value = 0.9;
  src.connect(amp);
  amp.connect(busIn);
  src.start(now + delay);
  activeVo = src;
  lastVoTime = now;
  duckBgm(1.1);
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
  play({ clip: 'pop', semi: Math.min(10, step * 0.5), gain: 0.82 });
  play({ clip: 'marimba-c5', semi: step, gain: 0.38 });
  play({ clip: 'marimba-c5', semi: step + 4, gain: 0.3, delay: 0.045 });
  if (combo >= 2) play({ clip: 'sparkle', semi: Math.min(12, step), gain: 0.4, delay: 0.05 });
  const now = ctx?.currentTime ?? 0;
  if (combo >= 2 || now - lastVoTime > 2.4) {
    const vo = VO_BY_COMBO[Math.min(VO_BY_COMBO.length - 1, Math.max(0, combo - 1))] ?? 'vo-sweet';
    playVoice(vo, 0.09);
  }
}

const FX_PLAY: Readonly<Record<FxEvent['kind'], (ev: FxEvent) => void>> = {
  fly: (ev) => sfxTap(ev.kind === 'fly' && ev.pair),
  pop: (ev) => sfxPop(ev.kind === 'pop' ? ev.combo : 1),
  shuffle: () => play({ clip: 'shuffle', gain: 0.78 }),
  reveal: () => play({ clip: 'sparkle', semi: 2, gain: 0.32 }),
  undo: () => play({ clip: 'undo', gain: 0.72 }),
  win: () => {
    play({ clip: 'win', gain: 0.88 });
    playVoice('vo-win', 0.28);
  },
  warn: () => play({ clip: 'warn', gain: 0.7 }),
  fail: () => play({ clip: 'fail', gain: 0.8 }),
};

export function playFxSound(ev: FxEvent): void {
  if (!isAudioMuted()) FX_PLAY[ev.kind](ev);
}
