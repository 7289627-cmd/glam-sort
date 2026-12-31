import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { dailyTiles } from './finger';

// The real standalone build (what itch.io gets), served from a subfolder. It has no QA hooks.
const PAGE = '/itch/index.html';
const FOLDER = `http://127.0.0.1:${process.env['GLAM_PORT'] ?? '4175'}/itch/`;
const winter = process.env['VITE_SEASON'] !== 'none';
const isTouch = { hasTouch: true, isMobile: true };

function watch(page: Page): readonly string[] {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text());
  });
  page.on('request', (r) => {
    if (!r.url().startsWith(FOLDER)) problems.push(r.url());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`);
  });
  return problems;
}

async function openStage1(page: Page): Promise<void> {
  await page.goto(PAGE);
  await expect(page.locator('.cg-tile')).toHaveCount(27);
  await expect(page.locator('[data-cg-layout-lbl]')).toHaveText(winter ? 'winter pavilion' : 'parisian pavilion');
}

async function clearStage1(page: Page): Promise<void> {
  for (let i = 0; i < 3; i += 1) await page.locator('.cg-tile.guide').first().tap();
  for (let uid = 4; uid <= 27; uid += 1) await page.locator(`[data-tile="${uid}"]`).tap();
  await expect(page.locator('.cg-clear-card')).toBeVisible();
}

test.describe('standalone build on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, ...isTouch });

  test('opens the new edition and keeps a finished stage after a reload', async ({ page }) => {
    const problems = watch(page);
    await openStage1(page);
    await clearStage1(page);
    await page.reload();
    await expect(page.locator('[data-stars]')).toHaveText('3');
    await page.locator('[data-cg-tab="map"]').tap();
    await expect(page.locator('.cg-stage-card.open')).toHaveCount(2);
    await page.locator('[data-cg-tab="daily"]').tap();
    await expect(page.locator('.cg-tile')).toHaveCount(dailyTiles());
    await page.locator('[data-cg-tab="boutique"]').tap();
    await page.locator('.cg-next-buy[data-arg="chandelier"]').tap();
    await expect(page.locator('.cg-station.lv-1')).toHaveCount(1);
    expect(problems).toEqual([]);
  });

  test('plays when the browser blocks storage', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get: () => {
          throw new DOMException('Access is denied for this document.', 'SecurityError');
        },
      });
    });
    const problems = watch(page);
    await openStage1(page);
    await clearStage1(page);
    await page.locator('[data-act="nextStage"]').tap();
    await expect(page.locator('[data-cg-stage-lbl]')).toHaveText('STAGE 2');
    await expect(page.locator('[data-stars]')).toHaveText('3');
    expect(problems).toEqual([]);
  });

  test('offers no ads when boosters and tray run out', async ({ page }) => {
    await openStage1(page);
    for (const left of ['1', '0', '0']) {
      await page.locator('[data-arg="shuffle"]').tap();
      await expect(page.locator('[data-bcnt="shuffle"]')).toHaveText(left);
      // Two taps in quick succession count as one.
      await page.waitForTimeout(700);
    }
    await expect(page.locator('.b-ad')).toHaveCount(0);
  });
});

test.describe('standalone build on a small phone held sideways', () => {
  test.use({ viewport: { width: 667, height: 320 }, ...isTouch });

  test('keeps the board between the header and the tray', async ({ page }) => {
    await openStage1(page);
    const box = (sel: string): Promise<DOMRect> => page.locator(sel).evaluate((el) => el.getBoundingClientRect());
    const [top, board, dock] = [await box('.cg-topbar'), await box('[data-cg-stage]'), await box('.cg-dock')];
    expect(board.top).toBeGreaterThanOrEqual(top.bottom - 6);
    expect(board.bottom).toBeLessThanOrEqual(dock.top + 6);
    expect(board.height).toBeGreaterThan(120);
    expect(dock.bottom).toBeLessThanOrEqual(322);
    await page.locator('[data-act="pause"]').tap();
    expect((await box('.modal-backdrop .card')).bottom).toBeLessThanOrEqual(320);
    await page.locator('[data-act="resume"]').tap();
    // A board that just came up takes no taps for a moment.
    await page.waitForTimeout(400);
    await clearStage1(page);
  });
});

test('standalone build runs inside a frame', async ({ page }) => {
  const problems = watch(page);
  await page.route('**/itch/host.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<iframe src="index.html" width="960" height="540"></iframe>' }),
  );
  await page.goto('/itch/host.html');
  const game = page.frameLocator('iframe');
  await game.locator('.cg-tile.guide').first().click();
  await expect(game.locator('.cg-tile')).toHaveCount(26);
  await page.keyboard.press('Escape');
  await expect(game.locator('[data-act="resume"]')).toBeVisible();
  expect(problems).toEqual([]);
});
