import fs from 'node:fs';
import { expect, test } from '@playwright/test';

fs.mkdirSync('qa-artifacts', { recursive: true });

test('phone layout (390x844): guided progression locks later cases and portrait drag pans scene', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?qa=1&freeze=1');
  await expect(page.locator('.case-card.next .cc-badge')).toHaveText('START HERE');
  await expect(page.locator('.case-card.locked')).toHaveCount(3);
  await expect(page.locator('.title-foot .cta')).toContainText('Start Case 1');
  await expect(page.locator('.guide-strip span')).toHaveCount(4);
  await page.screenshot({ path: 'qa-artifacts/mobile-title.png' });

  await page.locator('.title-foot .cta').click();
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'qa-artifacts/mobile-coldopen.png' });
  await page.locator('[data-act="coldSkip"]').click();
  await expect(page.locator('.tip-bar')).toContainText('Drag to pan');
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'qa-artifacts/mobile-hunt.png' });

  const before = await page.evaluate(() => window.__QA__?.zoneAt('cocoa-cup'));
  expect(before).not.toBeNull();
  await page.mouse.move(310, 380);
  await page.mouse.down();
  await page.mouse.move(90, 380, { steps: 8 });
  await page.mouse.up();
  const after = await page.evaluate(() => window.__QA__?.zoneAt('cocoa-cup'));
  expect(after).not.toBeNull();
  if (before && after) expect(Math.abs(after.x - before.x)).toBeGreaterThan(80);
});
