import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const KEY = 'glam_sort_cg_save_v9';
const SAVED = JSON.stringify({ unlockedStage: 10, stars: 12, totalStarsEarned: 20, bestScore: 9000 });

/**
 * A stand-in portal. Its store lives beside the page's own, so it survives a reload like the real one.
 * On the first visit it stays silent until `answer`, so a busy PC can't let it answer before the game has opened.
 * With `blind` its saves can't be read either, until the test clears that word.
 */
async function openWithoutPortal(page: Page, blind = false): Promise<void> {
  await page.addInitScript(
    ([key, saved, unreadable]) => {
      const visits = Number(sessionStorage.getItem('visits') ?? 0);
      sessionStorage.setItem('visits', String(visits + 1));
      if (visits === 0) localStorage.setItem(`portal:${key}`, saved);
      if (visits === 0) sessionStorage.setItem('blind', unreadable);
      const init = (): Promise<void> =>
        new Promise((resolve) => {
          if (visits === 0) window.addEventListener('portal-answer', () => resolve(), { once: true });
          else window.setTimeout(resolve, 50);
        });
      const data = {
        getItem: (k: string) => {
          if (sessionStorage.getItem('blind') === 'yes') throw Error('data module is not ready');
          return localStorage.getItem(`portal:${k}`);
        },
        setItem: (k: string, v: string) => localStorage.setItem(`portal:${k}`, v),
      };
      Object.assign(window, { CrazyGames: { SDK: { init, data } } });
    },
    [KEY, SAVED, blind ? 'yes' : ''] as const,
  );
  await page.goto('/?cg=1');
  await expect.poll(() => page.evaluate(() => window.__CG_QA__?.sdkLog() ?? [])).toContain('loadingStop');
  await expect(page.locator('[data-cg-stage-lbl]')).toHaveText('STAGE 1');
}

const answer = (page: Page): Promise<void> =>
  page.evaluate(() => void window.dispatchEvent(new Event('portal-answer')));

const save = (page: Page): Promise<{ stars: number; unlockedStage: number } | undefined> =>
  page.evaluate(() => window.__CG_QA__?.state().save);

const winStage = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const qa = window.__CG_QA__;
    for (let g = 0; g < 30 && qa?.state().modal.kind !== 'clear'; g += 1) {
      qa?.dispatch({ type: 'booster', id: 'magnet', free: true });
    }
  });

test('a slow portal start keeps the saved progress, the board in play and what was won', async ({ page }) => {
  await openWithoutPortal(page);
  await page.locator('.cg-tile.guide').first().click();
  await answer(page);
  await expect(page.locator('[data-stars]')).toHaveText('12');
  await expect(page.locator('[data-cg-stage-lbl]'), 'the board in play stays').toHaveText('STAGE 1');
  await winStage(page);
  const won = await save(page);
  expect(won?.stars).toBeGreaterThan(12);
  await page.reload();
  await expect(page.locator('[data-cg-stage-lbl]')).toHaveText('HARD STAGE 10');
  expect(await save(page)).toEqual(won);
});

test('an untouched opening board moves on to the saved stage', async ({ page }) => {
  await openWithoutPortal(page);
  await answer(page);
  await expect(page.locator('[data-cg-stage-lbl]')).toHaveText('HARD STAGE 10');
  await expect(page.locator('.cg-tile').first()).toBeVisible();
});

test('a portal save that cannot be read at first is left alone, and comes in by itself', async ({ page }) => {
  await openWithoutPortal(page, true);
  await answer(page);
  await winStage(page);
  const stars = (await save(page))?.stars ?? 0;
  expect(stars).toBeGreaterThan(0);
  const portalText = (): Promise<string | null> => page.evaluate((k) => localStorage.getItem(`portal:${k}`), KEY);
  await page.waitForTimeout(1500);
  expect(await portalText(), 'nothing is written over it').toBe(SAVED);
  await page.evaluate(() => sessionStorage.removeItem('blind'));
  await expect.poll(async () => (await save(page))?.unlockedStage, { timeout: 30_000 }).toBe(10);
  expect((await save(page))?.stars).toBe(12 + stars);
  expect(JSON.parse((await portalText()) ?? '')).toMatchObject({ unlockedStage: 10, stars: 12 + stars });
});
