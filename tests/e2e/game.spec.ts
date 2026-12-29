import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

fs.mkdirSync('qa-artifacts', { recursive: true });

// Waits for the pictures instead of trusting a fixed pause: a missing one still fails, a busy PC doesn't.
async function assertAllImagesLoaded(page: Page): Promise<void> {
  const broken = (): Promise<readonly string[]> =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll('img'))
        .filter((im) => !im.hidden && (!im.complete || im.naturalWidth === 0))
        .map((im) => im.src),
    );
  await expect.poll(broken, { message: 'zero broken images', timeout: 8000 }).toEqual([]);
}

async function triggerPinchRevive(page: Page): Promise<void> {
  await page.evaluate(() => {
    const qa = window.__QA__;
    if (!qa) return;
    while (qa.state().spec.wave < 4) qa.dispatch({ type: 'booster', id: 'magnet', free: true });
    for (let guard = 0; guard < 30 && qa.state().modal.kind !== 'revive'; guard += 1) {
      const s = qa.state();
      const counts = new Map<string, number>();
      for (const it of s.tray) counts.set(it.kind, (counts.get(it.kind) ?? 0) + 1);
      const isFree = (a: (typeof s.tiles)[number]): boolean =>
        !a.ice && !s.tiles.some((b) => b.z > a.z && Math.abs(b.x - a.x) < 2 && Math.abs(b.y - a.y) < 2);
      const next = s.tiles.find((t) => isFree(t) && (counts.get(t.kind) ?? 0) < 2);
      if (!next) break;
      qa.dispatch({ type: 'pick', tileUid: next.uid });
    }
  });
}

async function verifyPersistentDomTap(page: Page): Promise<void> {
  const keeperUid = await page.evaluate(() => {
    const node = document.querySelector<HTMLElement>('.tile-card:not(.guide)');
    node?.querySelector('.tile-img')?.setAttribute('data-keep', '1');
    return node?.dataset['tile'] ?? '';
  });
  await page.locator('.tile-card.guide').first().click();
  const res = await page.evaluate(
    (uid) => ({
      kept: document.querySelector(`[data-tile="${uid}"] .tile-img`)?.getAttribute('data-keep') === '1',
      trayCount: window.__QA__?.state().tray.length ?? -1,
    }),
    keeperUid,
  );
  expect(res.kept, 'untouched 3D tiles must never rebuild DOM').toBe(true);
  expect(res.trayCount, 'single tap picks exactly 1 tile').toBe(1);
}

test('Widescreen 3D Boutique Pyramid -> Runway Diamond (Mystery) -> Twin Mirrors (Ice) -> Revive', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?qa=1');

  await expect(page.locator('.title-screen')).toBeVisible();
  await assertAllImagesLoaded(page);
  await page.locator('[data-act="play"]').click();

  await expect(page.locator('.tile-card')).toHaveCount(21);
  await expect(page.locator('.left-panel')).toBeVisible();
  await expect(page.locator('.right-panel')).toBeVisible();
  await page.waitForTimeout(420);
  await page.screenshot({ path: 'qa-artifacts/cg-01-desktop-stage1.png' });

  await verifyPersistentDomTap(page);
  for (let i = 0; i < 2; i += 1) await page.locator('.tile-card.guide').first().click();
  for (let k = 0; k < 6; k += 1) {
    await page.evaluate(() => window.__QA__?.dispatch({ type: 'booster', id: 'magnet', free: true }));
    await page.waitForTimeout(20);
  }
  await expect(page.locator('.tile-card')).toHaveCount(30);
  await expect(page.locator('.tile-card.mystery').first()).toBeVisible();
  await page.waitForTimeout(450);
  await assertAllImagesLoaded(page);
  await page.screenshot({ path: 'qa-artifacts/cg-02-desktop-stage2-diamond.png' });

  for (let k = 0; k < 10; k += 1) {
    await page.evaluate(() => window.__QA__?.dispatch({ type: 'booster', id: 'magnet', free: true }));
    await page.waitForTimeout(20);
  }
  await expect(page.locator('.tile-card.iced').first()).toBeVisible();
  await page.waitForTimeout(420);
  await page.screenshot({ path: 'qa-artifacts/cg-03-desktop-stage3-ice.png' });

  await triggerPinchRevive(page);
  await expect(page.locator('.pill-tag.warn')).toHaveText('TRAY FULL');
  await page.waitForTimeout(240);
  await page.locator('[data-act="reviveFree"], [data-act="reviveAd"]').first().click();
  await expect(page.locator('.modal-backdrop')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('multi-viewport phone + split fit sweep: 3D Layered Board + 7-Slot Tray + Boosters', async ({ page }) => {
  for (const [name, w, h] of [
    ['phone-390x844', 390, 844],
    ['se-375x667', 375, 667],
    ['split-900x560', 900, 560],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?qa=1');
    await page.locator('[data-act="play"]').click();
    await page.evaluate(() => {
      const qa = window.__QA__;
      if (!qa) return;
      while (qa.state().spec.wave < 2) qa.dispatch({ type: 'booster', id: 'magnet', free: true });
    });
    await expect(page.locator('.tile-card')).toHaveCount(30);
    await page.waitForTimeout(420);
    await assertAllImagesLoaded(page);
    await page.screenshot({ path: `qa-artifacts/cg-fit-${name}.png` });
    const dock = await page.locator('.dock').boundingBox();
    expect(dock, `${name} dock`).not.toBeNull();
    if (dock) expect(dock.y + dock.height, `${name} fits cleanly`).toBeLessThanOrEqual(h + 2);
    const wrap = await page.locator('[data-tray-wrap]').boundingBox();
    const lastSlot = await page.locator('[data-tray="6"]').boundingBox();
    if (wrap && lastSlot) {
      expect(lastSlot.x + lastSlot.width, `${name} 7th tray slot inside border`).toBeLessThanOrEqual(
        wrap.x + wrap.width,
      );
    }
  }
});
