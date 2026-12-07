import { expect, type Page, test } from '@playwright/test';

async function openManorHunt(page: Page): Promise<readonly string[]> {
  await page.goto('/?qa=1');
  await page.locator('[data-act="startCase"][data-arg="manor"]').first().click();
  await page.locator('[data-act="coldSkip"]').click();
  await expect(page.locator('.clue-pill')).toHaveCount(6);
  return page.evaluate(() => {
    const s = window.__QA__?.state();
    return s?.screen.kind === 'run' && s.screen.run.play.kind === 'hunt' ? s.screen.run.play.hunt.targets : [];
  });
}

test('painted-in hunt: zero stickers, parallax-shifted click hits & spawns plate Polaroid', async ({ page }) => {
  const urls: string[] = [];
  page.on('request', (r) => urls.push(r.url()));
  const targets = await openManorHunt(page);
  expect(targets).toContain('cocoa-cup');
  expect(urls.some((u) => u.includes('/shared/') || u.includes('sprite'))).toBe(false);
  await page.evaluate(() => window.__QA__?.setTilt(0.8, -0.5));
  await page.waitForTimeout(80);
  const pt = await page.evaluate(() => window.__QA__?.zoneAt('cocoa-cup'));
  expect(pt).not.toBeNull();
  if (!pt) return;
  await page.mouse.click(pt.x, pt.y);
  await expect(page.locator('.clue-pill.done[data-slot="cocoa-cup"]')).toHaveCount(1);
  const thumbBg = await page.locator('.clue-pill.done[data-slot="cocoa-cup"] .slot-thumb').getAttribute('style');
  expect(thumbBg).toContain('plate.webp');
  await expect(page.locator('.ex-tag')).toContainText('EXHIBIT A');
});

test('loupe lens toggles and reveals bezel over scene', async ({ page }) => {
  await openManorHunt(page);
  await page.locator('[data-act="skill"][data-arg="loupe"]').click();
  await page.mouse.move(640, 360);
  await expect(page.locator('.lens-bezel.loupe')).toBeVisible();
  await page.locator('[data-act="skill"][data-arg="loupe"]').click();
  await expect(page.locator('.lens-bezel.hidden')).toHaveCount(1);
});
