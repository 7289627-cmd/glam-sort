import type { FxEvent } from '../core/types';

const CLIPS = [
  'marimba-c4',
  'marimba-g4',
  'marimba-c5',
  'tap',
  'pop',
  'sparkle',
  'confirm',
  'shuffle',
  'undo',
  'click',
  'warn',
] as const;

type ClipId = (typeof CLIPS)[number];
type PlayOpts = Readonly<{ clip: ClipId; semi?: number; gain?: number; delay?: number }>;

const SEMI = (n: number): number => Math.pow(2, n / 12);
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16] as const;

let ctx: AudioContext | null = null;
let busIn: DynamicsCompressorNode | null = null;
let master: GainNode | null = null;
let muted = false;
let portalMuted = false;
let bgmOn = false;
let bgmStep = 0;
let bgmTimer: number | null = null;
let loadingStarted = false;
const rawCache = new Map<ClipId, Promise<ArrayBuffer | null>>();
const buffers = new Map<ClipId, AudioBuffer>();

export const isAudioMuted = (): boolean => muted || portalMuted;

function syncMaster(): void {
  if (!master || !ctx) return;
  master.gain.setTargetAtTime(isAudioMuted() ? 0 : 0.9, ctx.currentTime, 0.02);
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
    master.gain.value = isAudioMuted() ? 0 : 0.9;
    busIn.connect(master);
    master.connect(ctx.destination);
    if (!loadingStarted) {
      loadingStarted = true;
      for (const id of CLIPS) void decodeClip(ctx, id);
    }
  }
  if (ctx?.state === 'suspended') void ctx.resume();
  syncMaster();
}

function play(o: PlayOpts): void {
  if (isAudioMuted() || !ctx || !busIn) return;
  const buf = buffers.get(o.clip);
  if (!buf) return;
  const src = ctx.createBufferSource();
  const amp = ctx.createGain();
  src.buffer = buf;
  src.playbackRate.value = SEMI(o.semi ?? 0);
  amp.gain.value = o.gain ?? 0.65;
  src.connect(amp);
  amp.connect(busIn);
  src.start(ctx.currentTime + (o.delay ?? 0));
}

// Cozy sunlit boutique rosewood marimba groove (C major 9 / F major 7)
const BGM_BASS: readonly (number | null)[] = [
  0,
  null,
  null,
  7,
  null,
  null,
  5,
  null,
  2,
  null,
  null,
  7,
  0,
  null,
  7,
  null,
];
const BGM_TOP: readonly (number | null)[] = [null, 4, 7, null, 11, null, 9, 7, null, 5, 9, null, 7, 4, null, 2];

function playBgmNote(clip: ClipId, semi: number | null | undefined, gain: number): void {
  if (typeof semi === 'number') play({ clip, semi, gain });
}

function tickBgm(): void {
  if (!bgmOn || isAudioMuted() || ctx?.state !== 'running') return;
  const i = bgmStep % BGM_BASS.length;
  bgmStep += 1;
  playBgmNote('marimba-c4', BGM_BASS[i], 0.085);
  const top = BGM_TOP[i];
  playBgmNote('marimba-g4', typeof top === 'number' ? top - 7 : null, 0.065);
}

export function setBgmActive(on: boolean): void {
  bgmOn = on;
  if (on && bgmTimer === null && typeof window !== 'undefined') {
    bgmTimer = window.setInterval(tickBgm, 278);
  }
}

export const setUserMuted = (m: boolean): void => {
  muted = m;
  syncMaster();
};

export const setPortalMuted = (m: boolean): void => {
  portalMuted = m;
  syncMaster();
};

export function playUiClick(): void {
  play({ clip: 'click', gain: 0.5 });
}

function sfxTap(pair: boolean): void {
  const jitter = (Math.random() - 0.5) * 0.7;
  play({ clip: 'tap', semi: (pair ? 4 : 0) + jitter, gain: 0.7 });
  play({ clip: 'marimba-g4', semi: (pair ? 5 : 0) + jitter * 0.5, gain: pair ? 0.34 : 0.16 });
  if (pair) play({ clip: 'sparkle', semi: 4, gain: 0.25, delay: 0.025 });
}

function sfxPop(combo: number): void {
  const step = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, combo - 1))] ?? 0;
  // Real recorded 3-layer stack: warm bass knock + tactile pluck + rosewood marimba triad
  play({ clip: 'warn', semi: -9, gain: 0.42 });
  play({ clip: 'pop', semi: Math.min(12, step * 0.6), gain: 0.65 });
  play({ clip: 'marimba-c5', semi: step, gain: 0.6 });
  play({ clip: 'marimba-c5', semi: step + 4, gain: 0.48, delay: 0.045 });
  play({ clip: 'marimba-c5', semi: step + 7, gain: 0.44, delay: 0.09 });
  if (combo >= 3) {
    play({ clip: 'sparkle', semi: Math.min(12, step), gain: 0.36, delay: 0.06 });
    play({ clip: 'marimba-c5', semi: step + 12, gain: 0.36, delay: 0.135 });
  }
}

function sfxWin(): void {
  play({ clip: 'confirm', gain: 0.55 });
  [0, 4, 7, 11, 12, 16].forEach((semi, i) => play({ clip: 'marimba-c5', semi, gain: 0.52, delay: i * 0.072 }));
  play({ clip: 'sparkle', semi: 7, gain: 0.38, delay: 0.28 });
}

function sfxFail(): void {
  [7, 4, 0].forEach((semi, i) => play({ clip: 'marimba-c4', semi, gain: 0.5, delay: i * 0.12 }));
}

const FX_PLAY: Readonly<Record<FxEvent['kind'], (ev: FxEvent) => void>> = {
  fly: (ev) => sfxTap(ev.kind === 'fly' && ev.pair),
  pop: (ev) => sfxPop(ev.kind === 'pop' ? ev.combo : 1),
  shuffle: () => {
    play({ clip: 'shuffle', gain: 0.55 });
    [0, 4, 7].forEach((semi, i) => play({ clip: 'marimba-g4', semi, gain: 0.24, delay: i * 0.055 }));
  },
  reveal: () => {
    play({ clip: 'sparkle', semi: 2, gain: 0.22 });
    play({ clip: 'marimba-c5', semi: 7, gain: 0.22, delay: 0.02 });
  },
  undo: () => play({ clip: 'undo', gain: 0.55 }),
  win: () => sfxWin(),
  warn: () => {
    play({ clip: 'warn', semi: 0, gain: 0.45 });
    play({ clip: 'warn', semi: 0, gain: 0.42, delay: 0.12 });
  },
  fail: () => sfxFail(),
};

export function playFxSound(ev: FxEvent): void {
  if (!isAudioMuted()) FX_PLAY[ev.kind](ev);
}
