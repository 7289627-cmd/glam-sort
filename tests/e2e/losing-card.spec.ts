import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { fillTray, middle, openGame, state, stopClock } from './finger';
import type { Finger, Spot } from './finger';

test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });

for (const [spot, height, hold] of [
  ['lowest', 700, 40],
  ['highest', 700, 100],
  ['lowest', 844, 100],
  ['highest', 844, 40],
] as const) {
  test(`the tap that fills the tray presses nothing on the losing card (${spot} tile, ${height} high)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height });
    const { tap } = await openGame(page);
    const open = await fillTray(page, 6);
    const spots = await Promise.all(open.map((uid) => middle(page, `[data-tile="${uid}"]`)));
    spots.sort((a, b) => (spot === 'lowest' ? b.y - a.y : a.y - b.y));
    const last = spots[0] ?? { x: 0, y: 0 };
    await stopClock(page);
    await tap(last.x, last.y, hold);
    await page.clock.runFor(400);
    await expect(page.locator('.card'), 'the seventh tile lands first').toHaveCount(0);
    await expect(page.locator('[data-card]')).toHaveCount(7);
    // The player goes on tapping for a moment, there and where the buttons turn up.
    for (let i = 0; i < 6; i += 1) {
      const at = i % 2 === 0 ? last : { x: 195, y: height * 0.64 + i * 14 };
      await tap(at.x, at.y);
      await page.clock.runFor(150);
    }
    await expect(page.getByRole('heading', { name: 'KEEP STAGE 1 GOING?' })).toBeVisible();
    expect(await state(page)).toMatchObject({ revivesLeft: 1, tray: { length: 7 }, modal: { kind: 'revive' } });
    await expect(page.locator('.card.asleep')).toBeVisible();
    await page.clock.runFor(600);
    await expect(page.locator('.card.asleep')).toHaveCount(0);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `qa-artifacts/touch-tray-full-${spot}-${height}.png` });
    const go = await middle(page, '[data-act="reviveFree"]');
    await tap(go.x, go.y);
    await page.clock.runFor(100);
    await expect(page.locator('.card')).toHaveCount(0);
    expect(await state(page)).toMatchObject({ revivesLeft: 0, tray: { length: 4 } });
  });
}

/** Fills the tray and stops the clock the moment the losing card opens. Returns where CONTINUE is. */
async function losingCard(page: Page, tap: Finger['tap']): Promise<Spot> {
  const open = await fillTray(page, 6);
  const last = await middle(page, `[data-tile="${open[0] ?? 0}"]`);
  await stopClock(page);
  await tap(last.x, last.y);
  await page.clock.runFor(500);
  await expect(page.locator('.card.asleep')).toBeVisible();
  return middle(page, '[data-act="reviveFree"]');
}

test('taps made while the picture stands still press nothing on the losing card', async ({ page }) => {
  const { tap } = await openGame(page);
  const go = await losingCard(page, tap);
  // The clock jumps on by a second without a new picture, as on a phone that draws the card for the first time.
  await page.clock.fastForward(1000);
  await tap(go.x, go.y);
  await page.clock.runFor(200);
  await tap(go.x, go.y);
  expect(await state(page)).toMatchObject({ revivesLeft: 1, tray: { length: 7 }, modal: { kind: 'revive' } });
  await page.clock.runFor(600);
  await tap(go.x, go.y);
  expect(await state(page)).toMatchObject({ revivesLeft: 0, tray: { length: 4 }, modal: { kind: 'none' } });
});

test('very fast presses on CONTINUE work after a second and a half', async ({ page }) => {
  const { tap } = await openGame(page);
  const go = await losingCard(page, tap);
  const presses = async (count: number): Promise<number> => {
    for (let i = 0; i < count; i += 1) {
      await tap(go.x, go.y);
      await page.clock.runFor(200);
    }
    return (await state(page)).revivesLeft;
  };
  expect(await presses(6)).toBe(1);
  expect(await presses(5)).toBe(0);
});
