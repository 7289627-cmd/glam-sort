import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { CgAction, CgState } from '../../src/core/cg-types';
import { calls, clearStage, count, fillTray, openPhone } from './phone-bridge';

const winter = process.env['VITE_SEASON'] !== 'none';
const OLD_KEY = 'glam_sort_save_v8';
const NEW_KEY = 'glam_sort_cg_save_v9';

const SITE = `http://127.0.0.1:${process.env['GLAM_PORT'] ?? '4175'}/`;

test.use({ viewport: { width: 390, height: 844 } });

async function send(page: Page, ...actions: readonly CgAction[]): Promise<void> {
  await page.evaluate((list) => {
    for (const a of list) window.__CG_QA__?.dispatch(a);
  }, actions);
}
async function state(page: Page): Promise<CgState> {
  const s = await page.evaluate(() => window.__CG_QA__?.state());
  if (!s) throw Error('No game state');
  return s;
}
const adsReady = (page: Page): Promise<void> => expect.poll(() => count(page, 'initialize')).toBe(1);
/** True when the game used the press itself; false means Android leaves the app. */
const pressBack = (page: Page): Promise<boolean> =>
  page.evaluate(() => !window.dispatchEvent(new Event('glam:back', { cancelable: true })));

test('iPhone: the board opens first, then age, tracking, consent and ads, in that order', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith(SITE) && !r.url().startsWith('data:')) outside.push(r.url());
  });
  await openPhone(page);
  await adsReady(page);
  expect(await calls(page)).toEqual([
    'ask',
    'trackingAuthorizationStatus',
    'requestTrackingAuthorization',
    'requestConsentInfo',
    'showConsentForm',
    'initialize',
  ]);
  const drawn = await page.evaluate(() => window.__BRIDGE__?.calls.map((c) => c.tilesDrawn));
  expect(new Set(drawn), 'every question comes on top of a finished board').toEqual(new Set([27]));
  expect(outside, 'the app needs nothing from the internet to open').toEqual([]);
});

test('Nothing is asked while the tiles still wait for their pictures', async ({ page }) => {
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/items/*.webp', async (route) => {
    await gate;
    await route.continue();
  });
  const opened = openPhone(page);
  await page.locator('.cg-root').waitFor({ state: 'attached' });
  await page.waitForTimeout(800);
  expect(await calls(page)).toEqual([]);
  release();
  await opened;
  await adsReady(page);
  expect(await page.evaluate(() => window.__BRIDGE__?.calls[0]?.tilesDrawn)).toBe(27);
});

test('Android skips the tracking question; a refusal means no ads and the game goes on', async ({ page }) => {
  await openPhone(page, { platform: 'android', consent: 'refused' });
  await expect.poll(() => calls(page)).toEqual(['ask', 'requestConsentInfo']);
  await expect(page.locator('html')).toHaveAttribute('data-privacy', 'options');
  await fillTray(page);
  await expect(page.locator('[data-act="reviveFree"]')).toBeVisible();
  expect(await calls(page)).toEqual(['ask', 'requestConsentInfo']);
});

test('Without a network the game plays on, with free revives and no ads', async ({ page, context }) => {
  await openPhone(page, { consent: 'offline' });
  await expect(page.locator('html')).toHaveAttribute('data-privacy', 'none');
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await clearStage(page);
  await page.locator('[data-act="nextStage"]').click();
  await expect(page.locator('[data-cg-stage-lbl]')).toHaveText('STAGE 2');
  await fillTray(page);
  await page.locator('[data-act="reviveFree"]').click();
  expect((await state(page)).tray).toHaveLength(4);
  expect(await count(page, 'initialize')).toBe(0);
});

test('Between-stage ads: none before stage 5 is cleared, then at most one every 150 seconds, never a banner', async ({
  page,
}) => {
  await openPhone(page);
  await adsReady(page);
  const next = async (): Promise<number> => {
    await clearStage(page);
    await send(page, { type: 'nextStage' });
    await expect.poll(async () => (await state(page)).adPlaying).toBe(false);
    return count(page, 'showInterstitial');
  };
  let now = Date.now();
  const wait = async (seconds: number): Promise<void> => {
    now += seconds * 1000;
    await page.clock.setFixedTime(now);
    await send(page, { type: 'tick', dt: seconds });
  };
  for (const stage of [1, 2, 3, 4]) expect(await next(), `after stage ${stage}`).toBe(0);
  expect(await next(), 'after stage 5').toBe(1);
  await wait(140);
  expect(await next(), 'before 150 seconds').toBe(1);
  await wait(150);
  await send(page, { type: 'restart' });
  expect(await count(page, 'showInterstitial'), 'restart').toBe(1);
  expect(await next(), 'after 150 seconds').toBe(2);
  expect(await count(page, 'showBanner')).toBe(0);
});

for (const [reward, paid] of [
  ['earned', true],
  ['closed', false],
  ['no fill', true],
  ['no network', true],
] as const) {
  test(`Watch an ad to go on: ${reward} ${paid ? 'pays out' : 'gives nothing'}`, async ({ page }) => {
    await openPhone(page, { reward });
    await adsReady(page);
    await fillTray(page);
    await page.locator('[data-act="reviveAd"]').click();
    await expect.poll(() => count(page, 'prepareRewardVideoAd')).toBe(1);
    await expect.poll(async () => (await state(page)).adPlaying).toBe(false);
    expect((await state(page)).modal.kind).toBe(paid ? 'none' : 'revive');
    expect(await page.evaluate(() => window.__BRIDGE__?.listeners.size)).toBe(0);
  });
}

test('A network lost during play still gives the Magnet for free', async ({ page }) => {
  await openPhone(page, { reward: 'no network' });
  await adsReady(page);
  const magnet = page.locator('[data-arg="magnet"]');
  for (let i = 0; i < 2; i += 1) await send(page, { type: 'booster', id: 'magnet' });
  await expect(magnet).toContainText('AD');
  const before = (await state(page)).cleared;
  await magnet.click();
  await expect.poll(async () => (await state(page)).cleared).toBe(before + 1);
  await expect(page.locator('[data-notice]')).toHaveText(/on us/);
});

test('Android back closes settings, then goes back to the board, then leaves the app', async ({ page }) => {
  await openPhone(page, { platform: 'android' });
  await page.locator('[data-act="pause"]').click();
  expect(await pressBack(page)).toBe(true);
  await expect(page.locator('.modal-backdrop')).toHaveCount(0);
  for (const tab of ['map', 'boutique']) {
    await page.locator(`[data-cg-tab="${tab}"]`).click();
    expect(await pressBack(page), tab).toBe(true);
    await expect(page.locator('[data-cg-stage]')).toBeVisible();
  }
  const board = (await state(page)).tiles.length;
  expect(await pressBack(page)).toBe(false);
  expect((await state(page)).tiles).toHaveLength(board);
});

test('Settings: privacy choices and policy, no keyboard help', async ({ page }) => {
  await openPhone(page);
  await adsReady(page);
  await page.locator('[data-act="pause"]').click();
  await expect(page.locator('.policy-link').first()).toHaveAttribute('href', /^https:.*privacy-policy\.html$/);
  await expect(page.locator('.card')).not.toContainText('Keys:');
  await page.locator('[data-act="privacyOptions"]').click();
  await expect
    .poll(async () => (await calls(page)).slice(-2))
    .toEqual(['showPrivacyOptionsForm', 'requestConsentInfo']);
});

test('Stars, best score and sound from app 1.0 move in once, and the 1.0 save stays', async ({ page }) => {
  const old = JSON.stringify({ v: 8, bestScore: 8420, bestWave: 6, runs: 9, stars: 23, theme: 'rose', muted: true });
  await page.addInitScript(([key, raw]) => window.localStorage.setItem(key, raw), [OLD_KEY, old] as const);
  await openPhone(page);
  const save = (await state(page)).save;
  expect(save).toMatchObject({ stars: 23, totalStarsEarned: 23, bestScore: 8420, muted: true, unlockedStage: 1 });
  await expect(page.locator('[data-stars]')).toHaveText('23');
  await send(page, { type: 'upgradeStation', id: 'chandelier' }, { type: 'mute' });
  const kept = (await state(page)).save;
  await page.reload();
  await page.locator('.cg-tile').first().waitFor();
  expect((await state(page)).save).toEqual(kept);
  expect(await page.evaluate((key) => window.localStorage.getItem(key), OLD_KEY)).toBe(old);
});

test('A damaged 1.0 save is left alone and the game still opens', async ({ page }) => {
  await page.addInitScript((key) => window.localStorage.setItem(key, '{"stars":'), OLD_KEY);
  await openPhone(page);
  expect((await state(page)).save.stars).toBe(0);
  expect(await page.evaluate((key) => window.localStorage.getItem(key), OLD_KEY)).toBe('{"stars":');
  expect(await page.evaluate((key) => window.localStorage.getItem(key), NEW_KEY)).not.toBeNull();
});

test('Sound comes back after iOS stops it', async ({ page }) => {
  await openPhone(page);
  await page.locator('.cg-tile:enabled').first().click();
  const audio = (): Promise<string | undefined> => page.evaluate(() => window.__AUDIO__?.[0]?.state);
  await expect.poll(audio).toBe('running');
  await page.evaluate(() => window.__AUDIO__?.[0]?.suspend());
  expect(await audio()).toBe('suspended');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect.poll(audio).toBe('running');
});

test('Sound comes back by itself when an ad closes, also on a card', async ({ page }) => {
  await openPhone(page);
  await page.locator('.cg-tile:enabled').first().click();
  const audio = (): Promise<string | undefined> => page.evaluate(() => window.__AUDIO__?.[0]?.state);
  await expect.poll(audio).toBe('running');
  for (const card of [false, true]) {
    if (card) await fillTray(page);
    await send(page, { type: 'ad', playing: true });
    await page.evaluate(() => window.__AUDIO__?.[0]?.suspend());
    expect(await audio()).toBe('suspended');
    await send(page, { type: 'ad', playing: false });
    await expect.poll(audio).toBe('running');
  }
});

test('A board in play is still there after the phone has closed the app', async ({ page }) => {
  await openPhone(page);
  await clearStage(page);
  await page.locator('[data-act="nextStage"]').click();
  await page.locator('.cg-tile:enabled').first().click();
  const before = await state(page);
  await page.reload();
  await page.locator('.cg-tile').first().waitFor();
  const after = await state(page);
  expect([after.spec.wave, after.tray, after.tiles]).toEqual([2, before.tray, before.tiles]);
  expect(after.save.stars).toBe(before.save.stars);
});

test('Winter ends by itself after January 31, 2027, also in an app left open', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 31, 23, 59));
  await openPhone(page);
  const name = page.locator('[data-cg-layout-lbl]');
  await expect(name).toHaveText(winter ? 'winter pavilion' : 'parisian pavilion');
  await page.locator('.cg-tile:enabled').first().click();
  await page.clock.setFixedTime(new Date(2027, 1, 1));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(name).toHaveText('parisian pavilion');
  await expect(page.locator('html')).not.toHaveAttribute('data-season', 'winter');
  expect((await state(page)).tray).toHaveLength(1);
  await expect(page.locator('[data-tray-wrap] [data-card]')).toHaveCount(1);
  await page.reload();
  await expect(name).toHaveText('parisian pavilion');
});
