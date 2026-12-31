import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { landTiles, measure } from './finger';
import { clearStage, count, fillTray, openPhone } from './phone-bridge';

type Screen = Readonly<{ width: number; height: number; top: number; bottom: number }>;
const PHONES: readonly Screen[] = [
  { width: 390, height: 844, top: 47, bottom: 34 },
  { width: 430, height: 932, top: 59, bottom: 34 },
  { width: 1024, height: 1366, top: 24, bottom: 20 },
];
const CHECKED = [
  '.cg-topbar :is(button, .cg-stat, .cg-mini-logo)',
  '.cg-tile',
  '.cg-tray-wrap',
  '.cg-boost',
  '.card',
  '.cg-station',
  '.cg-daily-banner',
].join(',');

/** Everything a finger or an eye needs sits between the notch and the home bar, and no text runs out of its box. */
async function checkFit(page: Page, screen: Screen, label: string): Promise<void> {
  await page.waitForTimeout(450);
  await page.screenshot({ path: `qa-artifacts/phone-${screen.width}x${screen.height}-${label}.png` });
  const out = await page.evaluate(
    ([sel, { width, height, top, bottom }]) =>
      [...document.querySelectorAll<HTMLElement>(sel)]
        .filter((el) => el.offsetParent !== null)
        .filter((el) => {
          const r = el.getBoundingClientRect();
          const outside = r.left < -1 || r.right > width + 1 || r.top < top - 1 || r.bottom > height - bottom + 1;
          return outside || (el.matches('button:not(.cg-boost, .cg-tile)') && el.scrollWidth > el.clientWidth + 2);
        })
        .map((el) => `${el.className} ${JSON.stringify(el.getBoundingClientRect())}`),
    [CHECKED, screen] as const,
  );
  expect(out, label).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth), label).toBe(screen.width);
}

async function resize(page: Page, screen: Screen): Promise<void> {
  await page.setViewportSize(screen);
  const cdp = await page.context().newCDPSession(page);
  const { top, bottom } = screen;
  await cdp.send('Emulation.setSafeAreaInsetsOverride', {
    insets: { top, topMax: top, bottom, bottomMax: bottom, left: 0, leftMax: 0, right: 0, rightMax: 0 },
  });
}

for (const screen of PHONES) {
  test(`nothing is clipped at ${screen.width}x${screen.height} with the notch and home bar`, async ({ page }) => {
    await resize(page, screen);
    await openPhone(page);
    await expect.poll(() => count(page, 'initialize')).toBe(1);
    await checkFit(page, screen, '1-stage');
    await page.locator('[data-act="pause"]').click();
    await expect(page.locator('[data-act="privacyOptions"]')).toBeVisible();
    await checkFit(page, screen, '2-settings');
    await page.locator('[data-act="resume"]').click();
    await clearStage(page);
    await expect(page.locator('.cg-clear-card')).toBeVisible();
    await page.waitForTimeout(900);
    await checkFit(page, screen, '3-clear');
    await page.locator('.card [data-act="upgradeStation"]').click();
    await expect(page.locator('.cg-clear-card')).toContainText('NEW IN YOUR BOUTIQUE');
    await page.waitForTimeout(500);
    await checkFit(page, screen, '3-clear-bought');
    await page.locator('.card [data-arg="play"]').click();
    await page.locator('[data-cg-tab="boutique"]').click();
    await checkFit(page, screen, '4-boutique');
    await page.locator('[data-cg-tab="map"]').click();
    await checkFit(page, screen, '5-stages');
    const last = page.locator('.cg-stage-card').last();
    await last.scrollIntoViewIfNeeded();
    await page.locator('.cg-map-view').evaluate((el) => el.scrollTo(0, el.scrollHeight));
    const box = await last.boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0), 'last stage').toBeLessThanOrEqual(screen.height - screen.bottom + 1);
    await page.screenshot({ path: `qa-artifacts/phone-${screen.width}x${screen.height}-6-stages-end.png` });
    await page.locator('[data-cg-tab="daily"]').click();
    await checkFit(page, screen, '7-daily');
    await clearStage(page);
    await page.locator('[data-act="nextStage"]').click();
    for (let stage = 2; stage <= 5; stage += 1) {
      await clearStage(page);
      await page.locator('[data-act="nextStage"]').click();
    }
    // The ad after stage 5 takes no taps while it is on screen, so let it come and go first.
    await expect.poll(() => count(page, 'showInterstitial')).toBe(1);
    await expect.poll(() => page.evaluate(() => window.__CG_QA__?.state().adPlaying)).toBe(false);
    await page.evaluate(() => window.__CG_QA__?.dispatch({ type: 'startStage', stage: 3 }));
    await fillTray(page);
    await expect(page.locator('[data-act="reviveAd"]')).toBeVisible();
    await checkFit(page, screen, '8-revive');
  });
}

test('turning an iPad keeps the board and fits both ways', async ({ page }) => {
  const upright: Screen = { width: 1024, height: 1366, top: 24, bottom: 20 };
  const sideways: Screen = { width: 1366, height: 1024, top: 24, bottom: 20 };
  await resize(page, upright);
  await openPhone(page);
  await page.locator('.cg-tile:enabled').first().click();
  await checkFit(page, upright, 'turn-1');
  await resize(page, sideways);
  await checkFit(page, sideways, 'turn-2');
  await expect(page.locator('.cg-tile')).toHaveCount(26);
  await expect(page.locator('[data-tray-wrap] [data-card]')).toHaveCount(1);
  await page.locator('[data-cg-tab="boutique"]').click();
  await checkFit(page, sideways, 'turn-2-boutique');
  await page.locator('[data-cg-tab="play"]').click();
  await resize(page, upright);
  await checkFit(page, upright, 'turn-3');
});

/** The smallest tile a finger gets on any of the boards, with the notch and home bar taken off. */
const EVERY_BOARD: readonly (readonly [Screen, number])[] = [
  [{ width: 390, height: 844, top: 47, bottom: 34 }, 47],
  [{ width: 375, height: 812, top: 50, bottom: 34 }, 45],
  [{ width: 375, height: 667, top: 20, bottom: 0 }, 38],
  [{ width: 430, height: 932, top: 59, bottom: 34 }, 43.5],
  [{ width: 402, height: 874, top: 62, bottom: 34 }, 47],
  [{ width: 360, height: 740, top: 28, bottom: 48 }, 36],
];
for (const [screen, least] of EVERY_BOARD) {
  test(`every board fits an app at ${screen.width}x${screen.height}`, async ({ page }) => {
    test.slow();
    await resize(page, screen);
    await page.addInitScript(() => window.localStorage.setItem('glam_sort_cg_save_v9', '{"v":9,"unlockedStage":36}'));
    await openPhone(page, { consent: 'refused' });
    for (let stage = 0; stage <= 36; stage += 1) {
      await page.evaluate(
        (n) => window.__CG_QA__?.dispatch(n === 0 ? { type: 'startDaily' } : { type: 'startStage', stage: n }),
        stage,
      );
      await landTiles(page);
      const name = stage === 0 ? 'the daily' : `stage ${stage}`;
      const seen = await measure(page);
      expect.soft(seen.smallest, name).toBeGreaterThanOrEqual(least);
      expect.soft([seen.hidden, seen.loose], `${name}: tiles and buttons out of sight`).toEqual([0, 0]);
      const lowest = await page.evaluate(() =>
        Math.max(...[...document.querySelectorAll('.cg-boost')].map((b) => b.getBoundingClientRect().bottom)),
      );
      expect
        .soft(lowest, `${name}: boosters above the home bar`)
        .toBeLessThanOrEqual(screen.height - screen.bottom + 1);
      if ([10, 14].includes(stage)) {
        await page.screenshot({ path: `qa-artifacts/phone-${screen.width}x${screen.height}-stage-${stage}.png` });
      }
    }
  });
}
