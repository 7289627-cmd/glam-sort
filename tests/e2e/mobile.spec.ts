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

test('game-ui-ux size sweep: split-pane (900x560), ultrawide (1920x810), and small phone (375x667) fit cleanly', async ({
  page,
}) => {
  for (const [name, w, h] of [
    ['split-900x560', 900, 560],
    ['ultrawide-1920x810', 1920, 810],
    ['phone-375x667', 375, 667],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?qa=1&freeze=1');
    const cta = await page.locator('.title-foot .cta').boundingBox();
    expect(cta, `${name} title CTA`).not.toBeNull();
    if (cta) expect(cta.y + cta.height, `${name} title CTA fits viewport`).toBeLessThanOrEqual(h + 2);
    await page.screenshot({ path: `qa-artifacts/sweep-${name}-title.png` });
    await page.locator('.title-foot .cta').click();
    await page.locator('[data-act="coldSkip"]').click();
    await expect(page.locator('.clue-pill')).toHaveCount(6);
    const canvasBox = await page.locator('.scene-canvas').boundingBox();
    expect(canvasBox, `${name} canvas`).not.toBeNull();
    if (canvasBox && w > h) expect(canvasBox.width / canvasBox.height).toBeCloseTo(16 / 9, 1);
    await page.screenshot({ path: `qa-artifacts/sweep-${name}-hunt.png` });
  }
});
