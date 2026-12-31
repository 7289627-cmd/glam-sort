import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { initCgGame } from '../../src/core/cg-engine';
import type { FxEvent } from '../../src/core/types';
import { defaultCgSave } from '../../src/platform/cg-save';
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
const page = new EventTarget();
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
const samples = {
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
    decodeAudioData: (ab: ArrayBuffer) => Promise.resolve({ ...samples, name: new TextDecoder().decode(ab) }),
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

const voices = (): string[] => started.filter((name) => name.startsWith('vo-'));
const pop = (combo: number): FxEvent => ({ kind: 'pop', combo, pts: 10, slots: [0, 1, 2], item: 'latte' });

it('rests between two calls in a row of matches, and says nothing about a mistake or a loss', async () => {
  const sfx = await load();
  sfx.unlockAudio();
  await settle(10);
  engine?.wake();
  sfx.setScene(initCgGame(defaultCgSave(), '2026-12-31'));
  for (const combo of [1, 2, 3, 4, 5]) sfx.playFxSound(pop(combo));
  expect(voices(), 'nothing for the first two, and the fifth comes too soon after the third').toHaveLength(1);
  sfx.playFxSound(pop(7));
  expect(voices(), 'seven in a row does not cut the last words off').toHaveLength(1);
  Object.assign(engine ?? {}, { currentTime: 2.6 });
  sfx.playFxSound(pop(8));
  expect(voices(), 'but has to wait less').toHaveLength(2);
  Object.assign(engine ?? {}, { currentTime: 9 });
  const four = pop(4);
  sfx.playFxSound(four);
  const { lineFor } = await import('../../src/view/voice');
  expect(voices()[2], 'what is heard is what the screen says').toBe(lineFor(four)?.clip);
  expect(voices()).toHaveLength(3);
  for (const kind of ['warn', 'fail', 'undo'] as const) sfx.playFxSound({ kind });
  expect(voices()).toHaveLength(3);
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

it('taps with the first sound of the game, higher for the second of a kind, and starts where it can be heard', async () => {
  const sfx = await load();
  sfx.unlockAudio();
  await settle(10);
  engine?.wake();
  await settle(10);
  [started, pitches, skipped] = [[], [], []];
  for (const nth of [1, 2, 3]) sfx.playFxSound({ kind: 'fly', item: 'ring', fromUid: nth, toSlot: 0, nth });
  sfx.playNo();
  expect(started).toEqual(['tap', 'tap', 'tap', 'warn']);
  expect(skipped, 'not with the silence before it').toEqual(Array(4).fill(0.023));
  [0, 3.5, 0, -4].forEach((note, i) => expect(Math.abs((pitches[i] ?? 99) - note)).toBeLessThan(0.36));
});

it('answers a tap before its file has come', async () => {
  const sfx = await load();
  online = false;
  sfx.unlockAudio();
  await settle(10);
  engine?.wake();
  sfx.playFxSound({ kind: 'fly', item: 'ring', fromUid: 1, toSlot: 0, nth: 1 });
  expect(started).toEqual(['blip']);
});
