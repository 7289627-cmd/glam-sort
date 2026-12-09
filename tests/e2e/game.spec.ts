import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

fs.mkdirSync('qa-artifacts', { recursive: true });

async function assertAllImagesLoaded(page: Page): Promise<void> {
  const broken = await page.evaluate(() =>
    Array.from(document.querySelectorAll('img'))
      .filter((im) => !im.complete || im.naturalWidth === 0)
      .map((im) => im.src),
  );
  expect(broken, 'zero broken images').toEqual([]);
}

async function triggerPinchRevive(page: Page): Promise<void> {
  await page.evaluate(() => {
    const qa = window.__QA__;
    if (!qa) return;
    while (qa.state().spec.wave < 4) qa.dispatch({ type: 'booster', id: 'magnet', free: true });
    const seen = new Set<string>();
    for (const c of qa.state().cells) {
      const top = c.stack[0];
      if (!top || seen.has(top.kind)) continue;
      seen.add(top.kind);
      qa.dispatch({ type: 'pick', cellId: c.id });
      if (qa.state().modal.kind === 'revive') break;
    }
  });
}

test('Block-Blast Endless Flow: instant board -> growing bar -> Big 4x4 Wave 2 -> Near-Miss Revive', async ({
  page,
}) => {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?qa=1');
  await expect(page.locator('.cabinet.grid-3 .cell')).toHaveCount(9);
  await expect(page.locator('[data-run-bar]')).toBeVisible();
  await assertAllImagesLoaded(page);
  await page.screenshot({ path: 'qa-artifacts/v4-01-wave1-desktop.png' });

  for (let i = 0; i < 3; i += 1) await page.locator('.item-btn.guide').first().click();
  for (let k = 0; k < 5; k += 1) {
    await page.evaluate(() => window.__QA__?.dispatch({ type: 'booster', id: 'magnet', free: true }));
    await page.waitForTimeout(20);
  }
  await expect(page.locator('.cabinet.grid-4 .cell')).toHaveCount(16);
  await expect(page.locator('[data-run-bar]')).toContainText('WAVE 2');
  await page.waitForTimeout(320);
  await assertAllImagesLoaded(page);
  await page.screenshot({ path: 'qa-artifacts/v4-02-wave2-4x4.png' });

  await page.locator('[data-act="openThemes"]').click();
  await expect(page.locator('.theme-grid .theme-tile')).toHaveCount(6);
  await page.waitForTimeout(260);
  await page.screenshot({ path: 'qa-artifacts/v4-02b-themes.png' });
  await page.locator('[data-act="resume"]').click();

  await triggerPinchRevive(page);
  await expect(page.locator('.pill-tag.warn')).toHaveText('TRAY FULL');
  await page.waitForTimeout(260);
  await page.screenshot({ path: 'qa-artifacts/v4-03-revive-modal.png' });
  await page.locator('[data-act="reviveFree"], [data-act="reviveAd"]').first().click();
  await expect(page.locator('.modal-backdrop')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('multi-viewport phone + split fit sweep: HUD + Growing Bar + Big 4x4 Board + Tactile Dock', async ({ page }) => {
  for (const [name, w, h] of [
    ['phone-390x844', 390, 844],
    ['se-375x667', 375, 667],
    ['split-900x560', 900, 560],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?qa=1');
    await page.evaluate(() => {
      const qa = window.__QA__;
      if (!qa) return;
      while (qa.state().spec.wave < 2) qa.dispatch({ type: 'booster', id: 'magnet', free: true });
    });
    await expect(page.locator('.cabinet.grid-4 .cell')).toHaveCount(16);
    await page.waitForTimeout(320);
    await assertAllImagesLoaded(page);
    await page.screenshot({ path: `qa-artifacts/v4-fit-${name}.png` });
    const dock = await page.locator('.dock').boundingBox();
    expect(dock, `${name} dock`).not.toBeNull();
    if (dock) expect(dock.y + dock.height, `${name} fits cleanly`).toBeLessThanOrEqual(h + 2);
  }
});
