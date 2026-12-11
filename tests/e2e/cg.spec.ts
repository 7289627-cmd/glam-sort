import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

fs.mkdirSync('qa-artifacts', { recursive: true });

async function assertAllImagesLoaded(page: Page): Promise<void> {
  const broken = await page.evaluate(() =>
    Array.from(document.querySelectorAll('img'))
      .filter((im) => !im.hidden && (!im.complete || im.naturalWidth === 0))
      .map((im) => im.src),
  );
  expect(broken, 'zero broken images').toEqual([]);
}

async function assertViewportFit(page: Page, w: number, h: number, label: string): Promise<void> {
  const topBar = await page.locator('.cg-topbar').boundingBox();
  const dock = await page.locator('.cg-dock').boundingBox();
  const tray = await page.locator('[data-tray-wrap]').boundingBox();
  const slot6 = await page.locator('[data-tray="6"]').boundingBox();
  const board = await page.locator('[data-cg-stage]').boundingBox();
  expect(topBar, `${label} topbar`).not.toBeNull();
  expect(dock, `${label} dock`).not.toBeNull();
  expect(board, `${label} board`).not.toBeNull();
  if (dock) {
    expect(dock.y + dock.height, `${label} dock bottom in viewport`).toBeLessThanOrEqual(h + 2);
    expect(dock.x + dock.width, `${label} dock right in viewport`).toBeLessThanOrEqual(w + 2);
  }
  if (tray && slot6) {
    expect(slot6.x + slot6.width, `${label} 7th slot inside tray`).toBeLessThanOrEqual(tray.x + tray.width + 2);
  }
  if (topBar && board && dock) {
    expect(board.y, `${label} board below topbar`).toBeGreaterThanOrEqual(topBar.y + topBar.height - 6);
    expect(board.y + board.height, `${label} board above dock`).toBeLessThanOrEqual(dock.y + 6);
  }
}

async function verifyPersistentDomAndClearStage1(page: Page): Promise<void> {
  const keeperUid = await page.evaluate(() => {
    const node = document.querySelector<HTMLElement>('.cg-tile:not(.guide)');
    node?.querySelector('.cg-tile-img')?.setAttribute('data-keep', '1');
    return node?.dataset['tile'] ?? '';
  });
  await page.locator('.cg-tile.guide').first().click();
  const res = await page.evaluate(
    (uid) => ({
      kept: document.querySelector(`[data-tile="${uid}"] .cg-tile-img`)?.getAttribute('data-keep') === '1',
      trayCount: window.__CG_QA__?.state().tray.length ?? -1,
    }),
    keeperUid,
  );
  expect(res.kept, 'untouched 3D tiles keep DOM').toBe(true);
  expect(res.trayCount, 'single click picks 1 tile').toBe(1);
  for (let i = 0; i < 2; i += 1) await page.locator('.cg-tile.guide').first().click();
  for (let k = 0; k < 8; k += 1) {
    await page.evaluate(() => window.__CG_QA__?.dispatch({ type: 'booster', id: 'magnet', free: true }));
    await page.waitForTimeout(20);
  }
}

async function verifyBoutiqueAndDaily(page: Page): Promise<void> {
  await page.locator('.cg-clear-card [data-act="switchTab"][data-arg="boutique"]').click();
  await expect(page.locator('.cg-boutique-view')).toBeVisible();
  await page.locator('[data-act="upgradeStation"][data-arg="chandelier"]').click();
  await page.waitForTimeout(260);
  await assertAllImagesLoaded(page);
  await page.screenshot({ path: 'qa-artifacts/cg-v2-1280-boutique.png' });
  const tierAfter = await page.evaluate(() => window.__CG_QA__?.state().save.boutique.chandelier ?? 0);
  expect(tierAfter, 'upgraded chandelier to tier 1').toBe(1);
  await page.locator('[data-act="switchTab"][data-arg="map"]').click();
  await expect(page.locator('.cg-map-view')).toBeVisible();
  await page.waitForTimeout(220);
  await page.screenshot({ path: 'qa-artifacts/cg-v2-1280-stages.png' });
  await page.locator('[data-act="startDaily"]').first().click();
  await expect(page.locator('.cg-tile')).toHaveCount(48);
  await page.waitForTimeout(360);
  await assertAllImagesLoaded(page);
  await assertViewportFit(page, 1280, 720, 'daily-1280');
  await page.screenshot({ path: 'qa-artifacts/cg-v2-1280-daily.png' });
}

test('CrazyGames 16:9 Panoramic Studio: Stage 1 -> Clear -> Boutique Makeover -> Stages -> Daily', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?cg=1');

  await expect(page.locator('.cg-tile')).toHaveCount(27);
  await expect(page.locator('.cg-tap-hand:not([hidden])')).toHaveCount(1);
  await page.waitForTimeout(380);
  await assertAllImagesLoaded(page);
  await assertViewportFit(page, 1280, 720, 'desktop-1280');
  await page.screenshot({ path: 'qa-artifacts/cg-v2-1280-stage1.png' });

  await verifyPersistentDomAndClearStage1(page);
  await expect(page.locator('.cg-clear-card')).toBeVisible();
  await page.waitForTimeout(280);
  await page.screenshot({ path: 'qa-artifacts/cg-v2-1280-clear.png' });

  await verifyBoutiqueAndDaily(page);

  await page.evaluate(() => {
    const qa = window.__CG_QA__;
    if (!qa) return;
    qa.dispatch({ type: 'startStage', stage: 2 });
    for (let g = 0; g < 30 && qa.state().modal.kind !== 'clear'; g += 1) {
      qa.dispatch({ type: 'booster', id: 'magnet', free: true });
    }
    qa.dispatch({ type: 'nextStage' });
  });
  await expect(page.locator('.cg-tile.iced').first()).toBeVisible();
  await page.waitForTimeout(360);
  await page.screenshot({ path: 'qa-artifacts/cg-v2-1280-stage3-ice.png' });
  expect(errs).toEqual([]);
});

test('CrazyGames embedded iframe 907x510 + mobile 390x844 fit sweep', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  for (const [name, w, h] of [
    ['907x510-iframe', 907, 510],
    ['390x844-mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?cg=1');
    await expect(page.locator('.cg-tile')).toHaveCount(27);
    await page.waitForTimeout(380);
    await assertAllImagesLoaded(page);
    await assertViewportFit(page, w, h, name);
    await page.screenshot({ path: `qa-artifacts/cg-v2-${name}.png` });
  }
  expect(errs).toEqual([]);
});
