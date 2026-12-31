import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type * as Sound from '../../src/view/sound';

/** A sound engine that behaves like an iPhone's: it sleeps until it is woken, and its clock stands still. */
let started: string[] = [];
let pitches: number[] = [];
let skipped: number[] = [];
let asked: string[] = [];
let online = true;
let answer = { ok: true, status: 200 };
let engine: { state: string; suspend: () => Promise<void>; wake: () => void } | null = null;
let hidden = false;
const events = new EventTarget();
const page = Object.assign(new EventTarget(), { documentElement: { dataset: { season: 'winter' } } });
Object.defineProperty(page, 'hidden', { get: () => hidden });

const param = () => ({
  value: 0,
  setTargetAtTime: vi.fn(),
  cancelScheduledValues: vi.fn(),
  setValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
});
const node = (name: string) => {
  const n = {
    buffer: { name },
    ...{ gain: param(), threshold: param(), ratio: param(), playbackRate: param(), frequency: param() },
    connect: (to: unknown) => to,
    start: (_at?: number, from = 0) => {
      started.push(n.buffer.name);
      skipped.push(from);
      pitches.push(12 * Math.log2(n.playbackRate.value));
    },
    stop: vi.fn(),
    loop: false,
  };
  return n;
};
/** What an iPhone makes of an mp3 with one channel: 23 ms of silence, then the sound. */
const wave = {
  sampleRate: 48000,
  getChannelData: () => new Float32Array(4800).map((_, i) => (i < 1104 ? 0.0001 : 0.3)),
};
function fakeEngine(): object {
  const own = new EventTarget();
  const to = (state: string): void => {
    made.state = state;
    own.dispatchEvent(new Event('statechange'));
  };
  const made = Object.assign(own, {
    state: 'suspended',
    currentTime: 0,
    destination: {},
    createDynamicsCompressor: () => node('bus'),
    createGain: () => node('gain'),
    createOscillator: () => node('blip'),
    createBufferSource: () => node('none'),
    decodeAudioData: (ab: ArrayBuffer) => Promise.resolve({ ...wave, name: new TextDecoder().decode(ab) }),
    resume: vi.fn(() => Promise.resolve()),
    suspend: vi.fn(() => {
      to('suspended');
      return Promise.resolve();
    }),
    wake: () => to('running'),
  });
  engine = made;
  return made;
}

const load = (): Promise<typeof Sound> => import('../../src/view/sound');
const settle = (ms: number): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);
beforeEach(() => {
  vi.useFakeTimers();
  [started, pitches, skipped, asked, online, engine, hidden] = [[], [], [], [], true, null, false];
  vi.stubGlobal('AudioContext', function AudioContext() {
    return fakeEngine();
  });
  answer = { ok: true, status: 200 };
  vi.stubGlobal('location', { protocol: 'https:' });
  vi.stubGlobal('window', events);
  vi.stubGlobal('document', page);
  vi.stubGlobal('fetch', (url: string) => {
    asked.push(url);
    const name = url.replace(/.*\/|\.mp3/g, '');
    const body = new TextEncoder().encode(name).buffer;
    return online ? Promise.resolve({ ...answer, arrayBuffer: () => Promise.resolve(body) }) : Promise.reject(Error());
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('plays only the newest sound when it wakes late, and nothing that is old by then', async () => {
  const sfx = await load();
  sfx.unlockAudio();
  await settle(10);
  for (let i = 0; i < 9; i += 1) sfx.playFxSound({ kind: 'undo' });
  sfx.playUiClick();
  expect(started, 'nothing is lined up while the clock stands still').toEqual([]);
  engine?.wake();
  expect(started).toEqual(['click']);
  await engine?.suspend();
  sfx.playUiClick();
  await settle(400);
  engine?.wake();
  expect(started, 'an old sound is dropped').toEqual(['click']);
  sfx.playUiClick();
  expect(started).toEqual(['click', 'click']);
});

it('fetches sounds again after the line was cut', async () => {
  const sfx = await load();
  online = false;
  sfx.preloadAudio();
  await settle(10);
  sfx.unlockAudio();
  await settle(10);
  engine?.wake();
  online = true;
  const before = asked.length;
  sfx.unlockAudio();
  await settle(10);
  expect(asked.length, 'not with every tap').toBe(before);
  await settle(4000);
  sfx.unlockAudio();
  await settle(10);
  sfx.playUiClick();
  expect(started).toEqual(['click']);
  await settle(9000);
  const all = asked.length;
  sfx.unlockAudio();
  expect(asked.length, 'nothing is fetched twice').toBe(all);
});

it('rests the sound while the page is away and wakes it on return and with every lifted finger', async () => {
  const sfx = await load();
  sfx.keepAudioAwake();
  events.dispatchEvent(new Event('pointerup'));
  if (!engine) throw Error('No sound engine');
  const made = engine;
  made.wake();
  hidden = true;
  page.dispatchEvent(new Event('visibilitychange'));
  expect(made.state).toBe('suspended');
  hidden = false;
  const resume = vi.spyOn(Object(made), 'resume').mockResolvedValue(undefined);
  page.dispatchEvent(new Event('visibilitychange'));
  expect(resume).toHaveBeenCalled();
  for (const state of ['suspended', 'interrupted']) {
    for (const lift of ['pointerup', 'touchend', 'click', 'keydown']) {
      made.state = state;
      resume.mockClear();
      events.dispatchEvent(new Event(lift));
      expect(resume, `${state} ${lift}`).toHaveBeenCalledOnce();
    }
  }
});

it('says what the screen says, never the same way twice running, and not at every match', async () => {
  const sfx = await load();
  sfx.unlockAudio();
  await settle(10);
  engine?.wake();
  const voices = (): string[] => started.filter((name) => name.startsWith('vo-'));
  const pop = (combo: number): void =>
    sfx.playFxSound({ kind: 'pop', combo, pts: 10, slots: [0, 1, 2], item: 'latte' });
  for (const combo of [1, 2, 3, 4, 5]) pop(combo);
  expect(voices(), 'the fifth comes too soon after the third').toEqual(['vo-fabulous-1']);
  pop(7);
  expect(voices(), 'seven in a row is rare enough to be said at once').toEqual(['vo-fabulous-1', 'vo-magnifique-1']);
  const at = (currentTime: number): unknown => Object.assign(engine ?? {}, { currentTime });
  at(30);
  for (const combo of [3, 4, 5]) pop(combo);
  at(60);
  pop(3);
  at(61);
  sfx.playFxSound({ kind: 'waveClear', wave: 1, pts: 10, stars: 3 });
  expect(voices().slice(2), 'the next time she waits for five, and a cleared stage never waits').toEqual([
    'vo-oohlala-1',
    'vo-fabulous-2',
    'vo-glamorous-1',
  ]);
  for (const kind of ['warn', 'fail', 'undo'] as const) sfx.playFxSound({ kind });
  expect(voices(), 'nothing is said about a mistake or a loss').toHaveLength(5);
  expect(asked.filter((url) => url.includes('bgm'))).toEqual(['./audio/bgm-winter.mp3']);
});

it('plays the files the iPhone app hands over without a status, and no broken ones from a website', async () => {
  answer = { ok: false, status: 0 };
  for (const [protocol, heard] of [
    ['https:', []],
    ['capacitor:', ['click']],
  ] as const) {
    vi.resetModules();
    started = [];
    vi.stubGlobal('location', { protocol });
    const sfx = await load();
    sfx.unlockAudio();
    await settle(10);
    engine?.wake();
    started = [];
    sfx.playUiClick();
    expect(started, protocol).toEqual(heard);
  }
});

it('taps in tune: three of a kind climb G, C, E, and a tile that is not free yet falls', async () => {
  const sfx = await load();
  sfx.unlockAudio();
  await settle(10);
  engine?.wake();
  await settle(10);
  [started, pitches, skipped] = [[], [], []];
  for (const nth of [1, 2, 3]) sfx.playFxSound({ kind: 'fly', item: 'ring', fromUid: nth, toSlot: 0, nth });
  sfx.playNo();
  expect(started).toEqual(['tap', 'tap', 'tap', 'tap', 'tap']);
  expect(skipped, 'a tap starts with its sound, not with the silence before it').toEqual(Array(5).fill(0.023));
  [0, 5, 9, -7, -12].forEach((note, i) => expect(Math.abs((pitches[i] ?? 99) - note)).toBeLessThan(0.11));
});

it('answers every tap before its file has come, also on a tile that is not free yet', async () => {
  const sfx = await load();
  online = false;
  sfx.unlockAudio();
  await settle(10);
  engine?.wake();
  sfx.playFxSound({ kind: 'fly', item: 'ring', fromUid: 1, toSlot: 0, nth: 1 });
  sfx.playNo();
  expect(started).toEqual(['blip', 'blip', 'blip']);
});
