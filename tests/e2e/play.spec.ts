import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

type Qa = Readonly<{ charges: number; tray: number; left: number; ads: number }>;
const qaState = (page: Page, id: 'undo' | 'magnet'): Promise<Qa> =>
  page.evaluate((booster) => {
    const qa = window.__CG_QA__ ?? window.__QA__;
    if (!qa) throw Error('Missing QA');
    const s = qa.state();
    const ads = qa.sdkLog().filter((entry) => entry === 'ad:rewarded').length;
    return { charges: s.charges[booster], tray: s.tray.length, left: s.tiles.length, ads };
  }, id);

// Opens an edition on a portal where every ad is watched to the end.
async function openWithAds(page: Page, cg: boolean): Promise<void> {
  await page.addInitScript(() => {
    const requestAd = (_: string, cb: Readonly<{ adFinished?: () => void }>): void => cb.adFinished?.();
    Object.assign(window, { CrazyGames: { SDK: { init: () => Promise.resolve(), ad: { requestAd } } } });
  });
  await page.goto(cg ? '/?cg=1' : '/');
  if (!cg) await page.locator('[data-act="play"]').click();
  await expect(page.locator('[data-tile]').first()).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => (window.__CG_QA__ ?? window.__QA__)?.sdkLog() ?? []))
    .toContain('loadingStop');
}

test('DAILY and the current stage lead back to the boards that were left', async ({ page }) => {
  await page.goto('/?cg=1');
  const left = page.locator('[data-cg-left]');
  const cards = page.locator('[data-card]');
  for (const uid of [1, 2, 3, 4]) await page.locator(`[data-tile="${uid}"]`).click();
  await expect(left).toHaveText('1 / 9 matches');
  await page.locator('[data-cg-tab="daily"]').click();
  // Every day has its own picture, so the number of matches changes at midnight, world time.
  await expect(left).toHaveText(/^0 \/ \d+ matches$/);
  for (let i = 0; i < 2; i += 1) await page.locator('.cg-tile:enabled').first().click();
  await page.locator('[data-cg-tab="map"]').click();
  await expect(page.locator('.cg-stage-card.current .sc-num')).toHaveText('STAGE 1');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'qa-artifacts/play-stages-during-daily.png' });
  await page.locator('.cg-stage-card.current').click();
  await expect(left).toHaveText('1 / 9 matches');
  await expect(cards).toHaveCount(1);
  await page.locator('[data-cg-tab="daily"]').click();
  await expect(cards).toHaveCount(2);
  await page.locator('[data-cg-tab="daily"]').click();
  await expect(cards).toHaveCount(2);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'qa-artifacts/play-daily-resumed.png' });
  await page.locator('[data-cg-tab="play"]').click();
  await expect(page.locator('[data-cg-stage-lbl]')).toHaveText('STAGE 1');
  await expect(cards).toHaveCount(1);
  await expect(page.locator('[data-score]')).not.toHaveText('0');
});

for (const cg of [true, false]) {
  test(`booster keys ignore repeat and never start an ad (cg=${String(cg)})`, async ({ page }) => {
    await openWithAds(page, cg);
    const start = await qaState(page, 'magnet');
    for (let i = 0; i < 5; i += 1) await page.keyboard.down('m');
    await page.keyboard.up('m');
    expect(await qaState(page, 'magnet')).toEqual({ ...start, charges: start.charges - 1, left: start.left - 3 });
    for (let i = 0; i < start.charges; i += 1) await page.keyboard.press('m');
    const spent = { ...start, charges: 0, left: start.left - 3 * start.charges };
    expect(await qaState(page, 'magnet')).toEqual(spent);
    await page.locator('[data-act="booster"][data-arg="magnet"]').click();
    await expect.poll(() => qaState(page, 'magnet')).toEqual({ ...spent, left: spent.left - 3, ads: 1 });
  });

  test(`no ad plays for an Undo that has nothing to undo (cg=${String(cg)})`, async ({ page }) => {
    await page.addInitScript(() => {
      type Draw = (this: CanvasRenderingContext2D, text: string, x: number, y: number) => void;
      const proto: { fillText: Draw } = CanvasRenderingContext2D.prototype;
      const draw = proto.fillText;
      proto.fillText = function (text, x, y) {
        if (text.startsWith('NOTHING')) document.body.dataset['note'] = text;
        draw.call(this, text, x, y);
      };
    });
    await openWithAds(page, cg);
    const undo = page.locator('[data-act="booster"][data-arg="undo"]');
    const pick = (): Promise<void> => page.locator('[data-tile]:enabled').first().click();
    const start = await qaState(page, 'undo');
    for (let i = 0; i < start.charges; i += 1) {
      await pick();
      await undo.click();
    }
    const spent = { ...start, charges: 0 };
    expect(await qaState(page, 'undo')).toEqual(spent);
    await undo.click();
    await expect(page.locator('body')).toHaveAttribute('data-note', 'NOTHING TO UNDO');
    await page.waitForTimeout(200);
    await page.screenshot({ path: `qa-artifacts/play-nothing-to-undo-${cg ? 'cg' : 'classic'}.png` });
    expect(await qaState(page, 'undo')).toEqual(spent);
    await pick();
    await undo.click();
    await expect.poll(() => qaState(page, 'undo')).toEqual({ ...spent, ads: 1 });
  });
}

test('the settings gear opens over STAGES and BOUTIQUE and closes back to them', async ({ page }) => {
  await page.goto('/?cg=1');
  const settings = page.getByRole('heading', { name: 'Studio Settings' });
  for (const [tab, view] of [
    ['map', '.cg-map-view'],
    ['boutique', '.cg-boutique-view'],
  ] as const) {
    await page.locator(`[data-cg-tab="${tab}"]`).click();
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(settings).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `qa-artifacts/play-settings-${tab}.png` });
    await page.locator('[data-act="resume"]').click();
    await expect(settings).toHaveCount(0);
    await expect(page.locator(view)).toBeVisible();
  }
});
