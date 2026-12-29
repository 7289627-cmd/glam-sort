import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const winter = process.env['VITE_SEASON'] !== 'none';

async function smallText(page: Page): Promise<readonly string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('.cg-root *')]
      .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== ''))
      .filter((el) => el.closest('.sr-only') === null && el.getBoundingClientRect().width > 0)
      .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 11)
      .map((el) => `${el.tagName}.${el.getAttribute('class') ?? ''}`),
  );
}

for (const [width, height] of [
  [800, 450],
  [821, 462],
  [1280, 720],
  [390, 844],
] as const) {
  test(`text is 11px or larger on every tab and in settings at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?cg=1');
    await expect(page.locator('.cg-tile')).toHaveCount(27);
    for (const tab of ['play', 'map', 'daily', 'boutique']) {
      await page.locator(`[data-cg-tab="${tab}"]`).click();
      await page.waitForTimeout(400);
      expect(await smallText(page), tab).toEqual([]);
      await page.screenshot({ path: `qa-artifacts/winter-${width}-${tab}.png` });
    }
    await page.locator('[data-act="pause"]').click();
    expect(await smallText(page), 'settings').toEqual([]);
  });
}

test('season switch controls backdrop, snow and names', async ({ page }) => {
  await page.goto('/?cg=1');
  await expect(page.locator('.cg-tile')).toHaveCount(27);
  const read = (): Promise<readonly string[]> =>
    page.evaluate(() => {
      const css = (sel: string, pseudo?: string): CSSStyleDeclaration =>
        getComputedStyle(document.querySelector(sel) ?? document.body, pseudo);
      return [css('.cg-studio').backgroundImage, css('.cg-tabletop', '::before').animationName];
    });
  const [backdrop, snow] = await read();
  expect(backdrop?.includes('winter-wide')).toBe(winter);
  // Only the picture for this shape of screen is downloaded.
  const season = winter ? 'winter' : 'bg';
  const loaded = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name));
  expect(loaded.filter((name) => /(wide|portrait)\.webp/.test(name)).map((name) => name.split('/').pop())).toEqual([
    `${season}-wide.webp`,
  ]);
  expect(snow).toBe(winter ? 'snow-far' : 'none');
  await expect(page.locator('[data-cg-layout-lbl]')).toHaveText(winter ? 'winter pavilion' : 'parisian pavilion');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect((await read())[1]).toBe('none');
});

test('six items wear winter pictures and names everywhere, or nowhere', async ({ page }) => {
  await page.goto('/?cg=1');
  await expect(page.locator('.cg-tile')).toHaveCount(27);
  const reskinned = /items\/(latte|headphones|heel|potion|bear|loupe)(-winter)?\.webp/;
  const check = async (where: string): Promise<void> => {
    const srcs = await page.evaluate(() =>
      [...document.querySelectorAll('.cg-root img, .cg-root image')].map(
        (el) => el.getAttribute('src') ?? el.getAttribute('href') ?? '',
      ),
    );
    const hits = srcs.filter((src) => reskinned.test(src));
    expect(hits.length, where).toBeGreaterThan(1);
    expect(
      hits.filter((src) => src.includes('-winter') !== winter),
      where,
    ).toEqual([]);
  };
  await page.locator('.cg-tile.guide').first().click();
  const name = winter ? 'hot chocolate' : 'latte';
  await expect(page.locator('.cg-tile.guide').first()).toHaveAttribute('aria-label', name);
  await expect(page.locator('.cg-collector img')).toHaveAttribute('alt', name);
  await check('board');
  for (const tab of ['map', 'boutique']) {
    await page.locator(`[data-cg-tab="${tab}"]`).click();
    await check(tab);
  }
});
