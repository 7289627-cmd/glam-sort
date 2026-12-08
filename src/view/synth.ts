export type AudioBus = Readonly<{
  ctx: AudioContext;
  dry: GainNode;
  wet: GainNode;
  noise: AudioBuffer;
}>;

let bus: AudioBus | null = null;

function makeImpulse(ctx: AudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * 0.24);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i += 1) {
      const env = Math.pow(1 - i / len, 2.8);
      lp = lp * 0.65 + (Math.random() * 2 - 1) * 0.35;
      data[i] = lp * env;
    }
  }
  return buf;
}

function makeNoise(ctx: AudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * 0.25);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function getBus(): AudioBus | null {
  return bus;
}

export function initBus(): void {
  if (!bus && typeof AudioContext !== 'undefined') {
    const ctx = new AudioContext();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 6;
    comp.attack.value = 0.004;
    comp.release.value = 0.14;
    const master = ctx.createGain();
    master.gain.value = 0.85;
    const dry = ctx.createGain();
    dry.gain.value = 1;
    const wet = ctx.createGain();
    wet.gain.value = 0.28;
    const rev = ctx.createConvolver();
    rev.buffer = makeImpulse(ctx);
    dry.connect(comp);
    wet.connect(rev);
    rev.connect(comp);
    comp.connect(master);
    master.connect(ctx.destination);
    bus = { ctx, dry, wet, noise: makeNoise(ctx) };
  }
  if (bus?.ctx.state === 'suspended') void bus.ctx.resume();
}

export type SnapSpec = Readonly<{ freq: number; q: number; dur: number; gain: number; delay?: number }>;

export function playNoiseSnap(b: AudioBus, s: SnapSpec): void {
  const t = b.ctx.currentTime + (s.delay ?? 0);
  const src = b.ctx.createBufferSource();
  src.buffer = b.noise;
  const flt = b.ctx.createBiquadFilter();
  flt.type = 'bandpass';
  flt.frequency.setValueAtTime(s.freq, t);
  flt.Q.value = s.q;
  const amp = b.ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(s.gain, t + 0.003);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + s.dur);
  src.connect(flt);
  flt.connect(amp);
  amp.connect(b.dry);
  src.start(t);
  src.stop(t + s.dur + 0.01);
}

export type MalletSpec = Readonly<{ freq: number; dur: number; gain: number; delay?: number; bright?: number }>;

export function playMarimba(b: AudioBus, s: MalletSpec): void {
  const t = b.ctx.currentTime + (s.delay ?? 0);
  const car = b.ctx.createOscillator();
  const mod = b.ctx.createOscillator();
  const modAmp = b.ctx.createGain();
  const flt = b.ctx.createBiquadFilter();
  const amp = b.ctx.createGain();
  car.type = 'sine';
  car.frequency.setValueAtTime(s.freq, t);
  mod.type = 'sine';
  mod.frequency.setValueAtTime(s.freq * 3.98, t);
  modAmp.gain.setValueAtTime(s.freq * (s.bright ?? 0.65), t);
  modAmp.gain.exponentialRampToValueAtTime(0.1, t + 0.042);
  flt.type = 'lowpass';
  flt.frequency.setValueAtTime(Math.min(7200, s.freq * 4.2), t);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(s.gain, t + 0.006);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + s.dur);
  mod.connect(modAmp);
  modAmp.connect(car.frequency);
  car.connect(flt);
  flt.connect(amp);
  amp.connect(b.dry);
  amp.connect(b.wet);
  car.start(t);
  mod.start(t);
  car.stop(t + s.dur + 0.02);
  mod.stop(t + s.dur + 0.02);
}

export type BendSpec = Readonly<{ f0: number; f1: number; dur: number; gain: number; delay?: number }>;

export function playBend(b: AudioBus, s: BendSpec): void {
  const t = b.ctx.currentTime + (s.delay ?? 0);
  const osc = b.ctx.createOscillator();
  const amp = b.ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(s.f0, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(36, s.f1), t + s.dur * 0.72);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(s.gain, t + 0.006);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + s.dur);
  osc.connect(amp);
  amp.connect(b.dry);
  osc.start(t);
  osc.stop(t + s.dur + 0.015);
}
