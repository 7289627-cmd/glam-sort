/* The touch in the hand: src/phone.ts decides when, src/platform/buzz.ts asks the phone. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { buzzes, clearStage, openPhone } from './phone-bridge';

const [MATCH, WIN] = [{ feel: 'match' }, { feel: 'win' }];
test.use({ viewport: { width: 390, height: 844 } });

async function match(page: Page): Promise<void> {
  for (let i = 0; i < 3; i += 1) await page.locator('.cg-tile.guide').first().click();
}

for (const platform of ['ios', 'android'] as const) {
  test(`${platform}: a match is felt once, single tiles are not, and a cleared stage is felt more`, async ({
    page,
  }) => {
    await openPhone(page, { platform });
    await page.locator('.cg-tile.guide').first().click();
    await page.locator('.cg-tile.guide').first().click();
    expect(await buzzes(page)).toEqual([]);
    await page.locator('.cg-tile.guide').first().click();
    await expect.poll(() => buzzes(page)).toEqual([MATCH]);
    await clearStage(page);
    await expect.poll(async () => (await buzzes(page)).at(-1)).toEqual(WIN);
    await page.locator('.cg-clear-card [data-act="upgradeStation"]').click();
    await expect.poll(async () => (await buzzes(page)).slice(-2)).toEqual([WIN, WIN]);
  });
}

test('The SFX switch stops it, the sound button does not', async ({ page }) => {
  await openPhone(page);
  await page.evaluate(() => {
    window.__CG_QA__?.dispatch({ type: 'mute' });
  });
  await match(page);
  await expect.poll(() => buzzes(page)).toEqual([MATCH]);
  await page.evaluate(() => {
    window.__CG_QA__?.dispatch({ type: 'audio', channel: 'effectsOff' });
  });
  await clearStage(page);
  await expect(page.locator('.cg-clear-card')).toBeVisible();
  expect(await buzzes(page)).toEqual([MATCH]);
});
