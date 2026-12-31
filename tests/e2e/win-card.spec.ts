import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { middle, openGame, state, stopClock } from './finger';

const stateOf = (page: Page) =>
  page.evaluate(() => {
    const s = window.__CG_QA__?.state();
    return { stars: s?.save.stars, pieces: s?.save.boutique, wave: s?.spec.wave, modal: s?.modal.kind };
  });
const clearStage = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const qa = window.__CG_QA__;
    for (let i = 0; i < 40 && qa?.state().modal.kind !== 'clear'; i += 1)
      qa?.dispatch({ type: 'booster', id: 'magnet', free: true });
  });

for (const [width, height] of [
  [390, 844],
  [320, 568],
  [844, 390],
] as const) {
  test(`the win card offers one piece of the boutique at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?cg=1');
    await expect(page.locator('.cg-tile')).toHaveCount(27);
    // The room was open before, so its drawing of the same piece is still in the page.
    await page.locator('[data-cg-tab="boutique"]').click();
    await page.locator('[data-cg-tab="play"]').click();
    await clearStage(page);
    const card = page.locator('.cg-clear-card');
    await expect(card.getByRole('button')).toHaveCount(2);
    await page.waitForTimeout(1900);
    await page.screenshot({ path: `qa-artifacts/win-card-${width}x${height}.png` });
    const { stars } = await stateOf(page);
    // The second half of a double tap lands where PLAY has come up. It must not start the next stage unseen.
    await card.locator('[data-act="upgradeStation"]').dblclick();
    await expect(card).toContainText('NEW IN YOUR BOUTIQUE');
    expect(await stateOf(page)).toMatchObject({ stars: (stars ?? 0) - 1, pieces: { chandelier: 1 }, modal: 'clear' });
    await expect(card.getByRole('button')).toHaveCount(1);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `qa-artifacts/win-card-${width}x${height}-bought.png` });
    const fits = await card.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return box.top >= 0 && box.bottom <= innerHeight && el.scrollHeight <= el.clientHeight + 1;
    });
    expect(fits, 'nothing of the card is cut off').toBe(true);
    await card.getByRole('button').click();
    expect(await stateOf(page)).toMatchObject({ wave: 2, modal: 'none' });
  });
}

test.describe('a player who goes on tapping', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('sees the win card and the new piece before any star is spent', async ({ page }) => {
    const { tap } = await openGame(page);
    await page.evaluate(() => {
      const qa = window.__CG_QA__;
      if (!qa) return;
      while (qa.state().tiles.length > 3) qa.dispatch({ type: 'booster', id: 'magnet', free: true });
      for (const t of qa.state().tiles.slice(1)) qa.dispatch({ type: 'pick', tileUid: t.uid });
    });
    await page.waitForTimeout(700);
    await stopClock(page);
    const taps = async (at: { x: number; y: number }, count: number): Promise<void> => {
      for (let i = 0; i < count; i += 1) {
        await tap(at.x, at.y);
        await page.clock.runFor(150);
      }
    };
    await taps(await middle(page, '[data-tile]:enabled'), 1);
    // A tab in this moment used to throw the card away.
    await taps(await middle(page, '[data-cg-tab="daily"]'), 1);
    await page.clock.runFor(700);
    const card = page.locator('.cg-clear-card');
    await expect(card).toBeVisible();
    const get = await middle(page, '.cg-clear-card [data-act="upgradeStation"]');
    await taps(get, 4);
    expect((await state(page)).save.boutique.chandelier).toBe(0);
    await page.clock.runFor(700);
    await taps(get, 1);
    await expect(card).toContainText('NEW IN YOUR BOUTIQUE');
    const play = await middle(page, '.cg-clear-card .cg-room-play');
    await taps(play, 5);
    expect(await state(page)).toMatchObject({ modal: { kind: 'clear' }, save: { boutique: { chandelier: 1 } } });
    await page.clock.runFor(700);
    await taps(play, 1);
    expect(await state(page)).toMatchObject({ modal: { kind: 'none' }, spec: { wave: 2 }, tray: { length: 0 } });
  });
});
