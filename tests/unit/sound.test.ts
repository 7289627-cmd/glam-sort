import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type * as Sound from '../../src/view/sound';

/** A sound engine that behaves like an iPhone's: it sleeps until it is woken, and its clock stands still. */
let started: string[] = [];
let asked: string[] = [];
let online = true;
let engine: { state: string; suspend: () => Promise<void>; wake: () => void } | null = null;
let hidden = false;
const events = new EventTarget();
const page = Object.assign(new EventTarget(), {});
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
    start: () => started.push(n.buffer.name),
    stop: vi.fn(),
    loop: false,
  };
  return n;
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
    decodeAudioData: (ab: ArrayBuffer) => Promise.resolve({ name: new TextDecoder().decode(ab) }),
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
  [started, asked, online, engine, hidden] = [[], [], true, null, false];
  vi.stubGlobal('AudioContext', function AudioContext() {
    return fakeEngine();
  });
  vi.stubGlobal('window', events);
  vi.stubGlobal('document', page);
  vi.stubGlobal('fetch', (url: string) => {
    asked.push(url);
    const name = url.replace(/.*\/|\.mp3/g, '');
    const body = new TextEncoder().encode(name).buffer;
    return online ? Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(body) }) : Promise.reject(Error());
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
