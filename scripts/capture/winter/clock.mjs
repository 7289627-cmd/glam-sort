// Both functions run inside the game page before any game code.

// The recorder decides when time moves, so every video frame is exactly 1/30 s of real game time
// however busy the PC is, and nothing is sped up or dropped.
export function installClock() {
  const g = globalThis;
  const timers = new Map();
  let now = 1000;
  let lastId = 0;
  let seed = 20261224;

  g.performance.now = () => now;
  // The game tells a slip of the finger from two taps by the time an event carries, so events follow this clock too.
  Object.defineProperty(g.Event.prototype, 'timeStamp', { get: () => now });
  const nextFrame = g.requestAnimationFrame.bind(g);
  g.requestAnimationFrame = (run) => nextFrame(() => run(now));
  g.setTimeout = (run, ms = 0, ...args) => {
    lastId += 1;
    timers.set(lastId, { at: now + ms, run: () => run(...args) });
    return lastId;
  };
  g.clearTimeout = (id) => timers.delete(id);
  // Same sparkles every time, so two recordings of one build match.
  g.Math.random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  g.recorder = {
    now: () => now,
    step(ms) {
      now += ms;
      const due = [...timers].filter(([, t]) => t.at <= now).sort((a, b) => a[1].at - b[1].at);
      for (const [id, t] of due) if (timers.delete(id)) t.run();
    },
  };
}

// The game's own mixer builds its sounds on an offline context: silent here, rendered to a file afterwards.
export function installAudio(audioSeconds) {
  const g = globalThis;
  const RATE = 48000;
  const { now } = g.recorder;
  let [ctx, origin, decoding] = [null, 0, 0];

  g.AudioContext = function RecordedAudio() {
    ctx = new g.OfflineAudioContext(2, audioSeconds * RATE, RATE);
    origin = now();
    const decode = ctx.decodeAudioData.bind(ctx);
    const decodeAudioData = (bytes) => {
      decoding += 1;
      return decode(bytes).finally(() => (decoding -= 1));
    };
    Object.defineProperties(ctx, {
      currentTime: { get: () => (now() - origin) / 1000 },
      state: { get: () => 'running' },
      resume: { value: () => Promise.resolve() },
      decodeAudioData: { value: decodeAudioData },
    });
    return ctx;
  };
  const stop = g.AudioScheduledSourceNode.prototype.stop;
  g.AudioScheduledSourceNode.prototype.stop = function stopNow(when = ctx.currentTime) {
    return stop.call(this, when);
  };
  g.recorder.soundReady = () => ctx !== null && decoding === 0;
  g.recorder.sound = async (from, seconds) => {
    const mix = await ctx.startRendering();
    const sides = [mix.getChannelData(0), mix.getChannelData(1)];
    const start = Math.round(((from - origin) / 1000) * RATE);
    const pcm = new Float32Array(Math.round(seconds * RATE) * 2);
    for (let i = 0; i < pcm.length; i += 1) pcm[i] = sides[i % 2][start + (i >> 1)] ?? 0;
    const bytes = new Uint8Array(pcm.buffer);
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return g.btoa(text);
  };
}
