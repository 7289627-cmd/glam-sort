import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ClaudeSnap } from '../../src/env';
import { CG_SAVE_KEY } from '../../src/platform/cg-save';
import type * as Store from '../../src/platform/claude-store';

const PATH = `data/users/me/${CG_SAVE_KEY}`;
let stored = new Map<string, string>();
let sets: string[] = [];
let refuse = false;
let tell: ((text: string) => void) | null = null;
const snap = (text: string | undefined, fromCache = false): ClaudeSnap => ({
  data: () => (text === undefined ? undefined : { text }),
  metadata: { fromCache, hasPendingWrites: false },
});
const doc = (path: string) => ({
  set: (body: Readonly<Record<string, unknown>>) =>
    new Promise<void>((resolve, reject) => {
      setTimeout(() => {
        if (refuse) {
          reject(Error('unavailable'));
          return;
        }
        stored.set(path, String(body['text']));
        if (path === PATH) sets.push(String(body['text']));
        resolve();
      }, 200);
    }),
  onSnapshot: (next: (s: ClaudeSnap) => void) => {
    if (path === PATH) tell = (text) => next(snap(text));
    next(snap('an old copy', true));
    setTimeout(() => next(snap(stored.get(path))), 100);
    return () => undefined;
  },
});
const parts: Readonly<Record<string, unknown>> = { db: { doc }, user: { id: () => Promise.resolve('me') } };
const load = (): Promise<typeof Store> => import('../../src/platform/claude-store');
async function visit() {
  const store = (await load()).claudeStore();
  if (!store?.init || !store.data?.getItem || !store.data.setItem) throw Error('No store');
  const { getItem, setItem } = store.data;
  const say = (text: string): void => setItem(CG_SAVE_KEY, text);
  return { ready: store.init(), read: () => getItem(CG_SAVE_KEY), say };
}

beforeEach(() => {
  vi.useFakeTimers();
  stored = new Map<string, string>();
  [sets, refuse, tell] = [[], false, null];
  const claude = { use: (part: string) => Promise.resolve(parts[part] ?? null) };
  vi.stubGlobal('window', { claude, setTimeout, clearTimeout });
  vi.stubGlobal('document', new EventTarget());
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('opens with what the store itself holds, never with a cached copy', async () => {
  stored.set(PATH, 'mine');
  const { ready, read, say } = await visit();
  say('a fresh start');
  await vi.advanceTimersByTimeAsync(100);
  await ready;
  expect(read()).toBe('mine');
  await vi.advanceTimersByTimeAsync(5000);
  expect(sets, 'nothing is written before the first answer').toEqual([]);
});

it('sends one write at a time with the newest text, tries again later, and sends the last move on leaving', async () => {
  const { ready, read, say } = await visit();
  await vi.advanceTimersByTimeAsync(100);
  await ready;
  for (const v of ['1', '2', '3']) say(v);
  await vi.advanceTimersByTimeAsync(200);
  expect(sets).toEqual(['1']);
  document.dispatchEvent(new Event('visibilitychange'));
  await vi.advanceTimersByTimeAsync(200);
  expect(sets).toEqual(['1', '3']);
  await vi.advanceTimersByTimeAsync(2000);
  refuse = true;
  say('4');
  await vi.advanceTimersByTimeAsync(2000);
  refuse = false;
  tell?.('from another device');
  expect(read(), 'what was not sent yet stays').toBe('4');
  say('5');
  await vi.advanceTimersByTimeAsync(2000);
  expect(sets).toEqual(['1', '3', '5']);
  tell?.('from another device');
  expect(read()).toBe('from another device');
});

it('is no store on a page that may not keep data, and is not there anywhere else', async () => {
  const { claudeStore } = await load();
  vi.stubGlobal('window', { claude: { use: () => Promise.resolve(null) } });
  await expect(claudeStore()?.init?.()).rejects.toThrow();
  vi.stubGlobal('window', {});
  expect(claudeStore()).toBeUndefined();
});
