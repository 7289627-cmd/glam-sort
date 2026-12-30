import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import type { CgSave } from '../../src/core/cg-types';
import { CG_SAVE_KEY as KEY, loadCgSave } from '../../src/platform/cg-save';
import { state } from './finger';

const seed = { unlockedStage: 9, stars: 14, totalStarsEarned: 24, bestScore: 9000 };

async function openTab(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.goto('/?cg=1');
  await expect(page.locator('.cg-tile').first()).toBeVisible();
  return page;
}
const stored = async (page: Page): Promise<CgSave> => {
  const text = await page.evaluate((key) => localStorage.getItem(key), KEY);
  return loadCgSave(() => text);
};
const buy = async (page: Page, id: string): Promise<void> => {
  await page.locator('[data-cg-tab="boutique"]').click();
  await page.locator(`[data-station="${id}"]`).click();
};

for (const told of [true, false]) {
  const how = told ? 'the browser tells it' : 'it only looks before a move';
  test(`an old tab takes in what another tab did, and its board stays: ${how}`, async ({ context }) => {
    await context.addInitScript(
      ([key, text]) => {
        if (localStorage.length === 0) localStorage.setItem(key, text);
      },
      [KEY, JSON.stringify(seed)] as const,
    );
    const old = await openTab(context);
    if (!told) {
      await old.addInitScript(() => {
        window.addEventListener('storage', (e) => e.stopImmediatePropagation(), true);
        window.addEventListener('visibilitychange', (e) => e.stopImmediatePropagation(), true);
      });
      await old.reload();
      await expect(old.locator('.cg-tile').first()).toBeVisible();
    }
    await old.locator('.cg-tile.playable').first().click();
    const board = await state(old);
    expect(board.tray).toHaveLength(1);

    const busy = await openTab(context);
    await buy(busy, 'chandelier');
    await expect.poll(async () => (await stored(busy)).stars).toBe(13);
    if (told) await expect(old.locator('[data-stars]')).toHaveText('13');
    await old.bringToFront();
    if (!told) expect((await state(old)).save.stars, 'nobody told this tab').toBe(14);
    await old.locator('[data-act="mute"]').first().click();
    expect(await stored(old)).toMatchObject({ stars: 13, muted: true, boutique: { chandelier: 1 }, unlockedStage: 9 });
    const after = await state(old);
    expect(after).toMatchObject({ tiles: board.tiles, tray: board.tray, modal: board.modal, spec: board.spec });
    expect(after.save).toMatchObject({ stars: 13, muted: true, boutique: { chandelier: 1 } });
    await expect(old.locator('[data-stars]')).toHaveText('13');
    await buy(old, 'espresso');
    await busy.bringToFront();
    await busy.reload();
    await expect(busy.locator('[data-stars]')).toHaveText('12');
    expect((await state(busy)).save).toMatchObject({ stars: 12, boutique: { chandelier: 1, espresso: 1 } });
  });
}
