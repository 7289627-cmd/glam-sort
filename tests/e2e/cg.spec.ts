import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { dailyTiles } from './finger';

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
  for (let uid = 4; uid <= 27; uid++) await page.locator(`[data-tile="${uid}"]`).click();
}

async function verifyBoutiqueAndDaily(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.locator('.cg-clear-card [data-act="upgradeStation"][data-arg="chandelier"]').click();
  await page.waitForTimeout(600);
  await page.locator('.cg-clear-card').getByRole('button', { name: 'PLAY STAGE 2' }).click();
  await page.locator('[data-cg-tab="boutique"]').click();
  await assertAllImagesLoaded(page);
  await page.locator('.cg-boutique-view').screenshot({ path: 'qa-artifacts/cg-v3-1280-boutique.png' });
  expect(await page.evaluate(() => window.__CG_QA__?.state().save.boutique.chandelier)).toBe(1);
  await page.waitForTimeout(600);
  await page.locator('.cg-next-buy[data-arg="espresso"]').click();
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: 'PLAY STAGE 2' }).click();
  await expect(page.locator('[data-cg-stage-lbl]')).toHaveText('STAGE 2');
  await expect(page.locator('.cg-tile').first()).toBeVisible();
  await page.locator('[data-act="switchTab"][data-arg="map"]').click();
  await expect(page.locator('.cg-map-view')).toBeVisible();
  await page.waitForTimeout(220);
  await page.screenshot({ path: 'qa-artifacts/cg-v3-1280-stages.png' });
  await page.locator('[data-act="startDaily"]').first().click();
  await expect(page.locator('.cg-tile')).toHaveCount(dailyTiles());
  await page.waitForTimeout(360);
  await assertAllImagesLoaded(page);
  await assertViewportFit(page, 1280, 720, 'daily-1280');
  await page.screenshot({ path: 'qa-artifacts/cg-v3-1280-daily.png' });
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
  await page.screenshot({ path: 'qa-artifacts/cg-v3-1280-stage1.png' });

  await verifyPersistentDomAndClearStage1(page);
  await expect(page.locator('.cg-clear-card')).toContainText('GLAMOROUS!');
  await page.waitForTimeout(280);
  await page.screenshot({ path: 'qa-artifacts/cg-v3-1280-clear.png' });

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
  await page.screenshot({ path: 'qa-artifacts/cg-v3-1280-stage3-ice.png' });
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
    await page.screenshot({ path: `qa-artifacts/cg-v3-${name}.png` });
    await page.locator('[data-cg-tab="boutique"]').click();
    await expect(page.locator('.cg-station')).toHaveCount(6);
    const fit = await page.locator('.cg-room-canvas').evaluate((room) => {
      const bounds = room.getBoundingClientRect();
      return [...room.querySelectorAll('.cg-station,.st-pedestal')].every((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.left >= bounds.left &&
          r.right <= bounds.right &&
          r.top >= bounds.top &&
          r.bottom <= bounds.bottom &&
          el.scrollWidth <= el.clientWidth + 1
        );
      });
    });
    expect(fit).toBe(true);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.screenshot({ path: `qa-artifacts/cg-v3-${name}-boutique.png` });
  }
  expect(errs).toEqual([]);
});

for (const cg of [true, false]) {
  test(`restart restores all tile coordinates (cg=${String(cg)})`, async ({ page }) => {
    await page.goto(cg ? '/?cg=1' : '/');
    if (!cg) await page.locator('[data-act="play"]').click();
    await page.locator('[data-act="pause"]').click();
    await page.locator('[data-act="restart"]').click();
    const positions = await page.evaluate((useCg) => {
      const state = useCg ? window.__CG_QA__?.state() : window.__QA__?.state();
      if (!state) throw Error('Missing game');
      const { cols, rows } = state.spec;
      return state.tiles.map((t) => {
        const el = document.querySelector(`[data-tile="${t.uid}"]`);
        if (!(el instanceof HTMLElement)) throw Error('Missing tile');
        const style = el.style;
        return {
          actual: [style.left, style.top, style.width, style.height, style.zIndex, style.getPropertyValue('--z')].map(
            parseFloat,
          ),
          expected: [
            (50 * t.x) / cols,
            (50 * t.y) / rows,
            100 / cols,
            100 / rows,
            useCg ? t.z * 30 + t.y * 2 + 1 : t.z * 20 + t.y + 1,
            t.z,
          ],
        };
      });
    }, cg);
    expect(positions.length).toBeGreaterThan(0);
    for (const pos of positions) pos.expected.forEach((n, i) => expect(pos.actual[i]).toBeCloseTo(n, 3));
  });
}
test('Escape preserves revive and game over', async ({ page }) => {
  await page.goto('/?cg=1');
  await page.locator('[data-cg-tab="daily"]').click();
  const whole = await page.evaluate(() => window.__CG_QA__?.state().tiles.length ?? 0);
  await page.evaluate(() => {
    const qa = window.__CG_QA__;
    if (!qa) return;
    for (let i = 0; i < 7; i++) {
      const s = qa.state();
      const counts = new Map<string, number>();
      for (const item of s.tray) counts.set(item.kind, (counts.get(item.kind) ?? 0) + 1);
      const next = s.tiles.find(
        (t) => (counts.get(t.kind) ?? 0) < 2 && document.querySelector(`[data-tile="${t.uid}"]:enabled`) !== null,
      );
      if (next) qa.dispatch({ type: 'pick', tileUid: next.uid });
    }
  });
  const again = page.locator('[data-act="restart"]');
  await again.press('Escape');
  await expect(again, 'Escape does not close a losing card').toBeVisible();
  await again.click();
  await expect(page.locator('.cg-tile'), 'the same daily board again').toHaveCount(whole);
});

test('Tour 2 launches Stage 40 and SDK play follows loadingStop', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('glam_sort_cg_save_v9', JSON.stringify({ unlockedStage: 40 })));
  await page.goto('/?cg=1');
  await page.locator('[data-cg-tab="map"]').click();
  const launch = page.getByRole('button', { name: 'TOUR 2 · CONTINUE STAGE 40' });
  await expect(launch).toBeVisible();
  await page.screenshot({ path: 'qa-artifacts/cg-v3-tour-2.png' });
  await launch.click();
  await expect(page.locator('[data-cg-stage-lbl]')).toHaveText('STAGE 40');
  await expect(page.locator('.cg-tile').first()).toBeVisible();
  const log = await page.evaluate(() => window.__CG_QA__?.sdkLog() ?? []);
  expect(log.indexOf('loadingStop')).toBeGreaterThanOrEqual(0);
  expect(log.indexOf('gameplayStart')).toBeGreaterThan(log.indexOf('loadingStop'));
});

test('header labels stay inside the bar and clear of the score', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('glam_sort_cg_save_v9', JSON.stringify({ stars: 123, bestScore: 123456 })),
  );
  for (const [width, height] of [
    [1920, 1080],
    [800, 450],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/?cg=1');
    await expect(page.locator('.cg-tile')).toHaveCount(27);
    const edge = (sel: string, side: 'bottom' | 'left' | 'right'): Promise<number> =>
      page
        .locator(sel)
        .first()
        .evaluate((el, s) => el.getBoundingClientRect()[s], side);
    expect(await edge('.cg-tab', 'bottom'), `tabs at ${width}`).toBeLessThanOrEqual(await edge('.cg-topbar', 'bottom'));
    expect(await edge('.cg-fever-pill', 'right'), `score at ${width}`).toBeLessThan(await edge('.cg-stat', 'left'));
  }
});
