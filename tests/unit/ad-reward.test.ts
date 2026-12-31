import { beforeEach, expect, it, vi } from 'vitest';
import { askReward } from '../../src/ad-reward';
import type { AdHooks, AdOutcome } from '../../src/platform/ad-request';

const mock = vi.hoisted(() => ({ requestAd: vi.fn(), shown: { text: '' } }));
vi.mock('../../src/platform/sdk', () => ({ requestAd: mock.requestAd }));
vi.mock('../../src/view/notice', () => ({
  showNotice: (text: string) => (mock.shown.text = text),
  hideNotice: () => (mock.shown.text = ''),
}));
type More = Omit<AdHooks, 'onState'>;
type Ask = (kind: string, onState: AdHooks['onState'], more: More) => Promise<AdOutcome>;
const answer = (ask: Ask): void => void mock.requestAd.mockImplementationOnce(ask);
const prize = { type: 'revive' } as const;
const still = (): boolean => true;
beforeEach(() => {
  vi.stubGlobal('window', globalThis);
  mock.requestAd.mockReset();
  mock.shown.text = '';
});

it('says that it is waiting, and pays once for one finished ad', async () => {
  const send = vi.fn();
  let finish: (out: AdOutcome) => void = () => undefined;
  answer((_, onState) => {
    onState(true);
    return Promise.resolve('finished');
  });
  answer(() => new Promise((resolve) => (finish = resolve)));
  await askReward({ send, prize, still });
  expect(send.mock.calls).toEqual([[{ type: 'ad', playing: true }], [prize]]);
  const waiting = askReward({ send, prize, still });
  expect(mock.shown.text).toBe('Getting your ad ready…');
  await askReward({ send, prize, still });
  expect(mock.requestAd, 'a second tap does not ask twice').toHaveBeenCalledTimes(2);
  finish('finished');
  await waiting;
  expect(mock.shown.text).toBe('');
});

it('pays for an ad that came late but was watched, and never twice', async () => {
  const send = vi.fn();
  let late: More = {};
  const lateAd = (_: string, __: unknown, more: More): Promise<AdOutcome> => {
    late = more;
    return Promise.resolve('unavailable');
  };
  answer(lateAd);
  await askReward({ send, prize, still });
  expect(send).not.toHaveBeenCalled();
  late.onLateFinish?.();
  expect(send.mock.calls).toEqual([[prize]]);
  answer(lateAd);
  await askReward({ send, prize, still, freeIfNone: true });
  late.onLateFinish?.();
  expect(send, 'already given for free').toHaveBeenCalledTimes(2);
});

it('takes the waiting sign away from someone who starts again meanwhile', async () => {
  vi.useFakeTimers();
  let here = true;
  let finish: (out: AdOutcome) => void = () => undefined;
  answer(() => new Promise((resolve) => (finish = resolve)));
  const asked = askReward({ send: vi.fn(), prize, still: () => here });
  expect(mock.shown.text).toContain('Getting your ad ready');
  here = false;
  await vi.advanceTimersByTimeAsync(400);
  expect(mock.shown.text).toBe('');
  finish('disabled');
  await asked;
  vi.useRealTimers();
});

it.each<[AdOutcome, boolean, boolean, RegExp]>([
  ['error', false, false, /^No ad right now.*start again for free/],
  ['unavailable', false, false, /^No ad right now.*start again for free/],
  ['disabled', false, false, /^No ad right now/],
  ['cancelled', false, false, /closed early/],
  ['error', true, false, /^No ad right now/],
  ['cancelled', true, false, /closed early/],
  ['unavailable', true, true, /on us/],
])('answers an ad that ended as %s (phone edition: %s)', async (out, freeIfNone, paid, text) => {
  const send = vi.fn();
  answer(() => Promise.resolve(out));
  await askReward({ send, prize, still, freeIfNone });
  expect(send.mock.calls).toEqual(paid ? [[prize]] : []);
  expect(mock.shown.text).toMatch(text);
});
