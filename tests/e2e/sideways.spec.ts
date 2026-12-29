import { expect, test } from '@playwright/test';

// Heights a phone browser really leaves when it is held sideways. At 667 wide the board once shrank to nothing.
for (const [width, height] of [
  [568, 320],
  [667, 331],
  [667, 375],
  [740, 320],
  [844, 330],
] as const) {
  test(`every tile, the tray, the boosters and the top bar fit on a sideways ${width}x${height} phone`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?cg=1');
    await expect(page.locator('.cg-tile')).toHaveCount(27);
    await page.waitForTimeout(900);
    const boxes = await page.evaluate(() => {
      const list = (sel: string): readonly DOMRect[] =>
        [...document.querySelectorAll(sel)].map((el) => el.getBoundingClientRect());
      const inside = (r: DOMRect): boolean =>
        r.left >= -1 && r.top >= -1 && r.right <= window.innerWidth + 1 && r.bottom <= window.innerHeight + 1;
      const parts = list('.cg-tile, .cg-tray-slot, .cg-boost, .cg-tab, .cg-ic-btn');
      return {
        smallestTile: Math.min(...list('.cg-tile').map((r) => r.width)),
        outside: parts.filter((r) => !inside(r)).length,
        tileUnderTray: list('.cg-tile').filter((r) => r.bottom > (list('.cg-dock')[0]?.top ?? 0) + 1).length,
      };
    });
    expect(boxes.smallestTile).toBeGreaterThan(50);
    expect(boxes.outside).toBe(0);
    expect(boxes.tileUnderTray).toBe(0);
    await page.locator('.cg-tile.playable').first().click();
    await expect(page.locator('.cg-tray-slots [data-card]')).toHaveCount(1);
    // Big numbers must not slide under each other in the top bar.
    const gap = await page.evaluate(() => {
      const big = {
        '[data-score]': '123,450',
        '[data-best]': '123,450',
        '[data-stars]': '88',
        '[data-combo-num]': '×12',
      };
      for (const [sel, text] of Object.entries(big)) document.querySelector(sel)?.replaceChildren(text);
      const box = (sel: string): DOMRect => document.querySelector(sel)?.getBoundingClientRect() ?? new DOMRect();
      return box('.cg-stat.gold').left - box('[data-combo-num]').right;
    });
    expect(gap).toBeGreaterThan(0);
    // Every button of the settings card can be reached without scrolling.
    await page.locator('[data-act="pause"]').click();
    const card = await page.locator('.modal-backdrop .card').boundingBox();
    expect(card?.y).toBeGreaterThanOrEqual(0);
    expect((card?.y ?? 0) + (card?.height ?? 999)).toBeLessThanOrEqual(height);
    await page.locator('[data-act="resume"]').click();
    await expect(page.locator('.modal-backdrop')).toHaveCount(0);
  });
}

for (const [width, height] of [
  [568, 320],
  [667, 331],
  [740, 320],
  [844, 330],
  [844, 390],
] as const) {
  test(`the furniture and the long stage names have room at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?cg=1');
    const save = { unlockedStage: 18, stars: 6, totalStarsEarned: 9, boutique: { chandelier: 1, handbag: 2 } };
    await page.evaluate((text) => localStorage.setItem('glam_sort_cg_save_v9', text), JSON.stringify(save));
    await page.reload();
    await expect(page.locator('.cg-tile').first()).toBeVisible();
    // Before the font has arrived the names are a few pixels wider.
    await page.evaluate(() => document.fonts.ready.then(() => true));
    for (let stage = 1; stage <= 18; stage += 1) {
      await page.evaluate((n) => window.__CG_QA__?.dispatch({ type: 'startStage', stage: n }), stage);
      const gaps = await page.evaluate(() => {
        const box = (sel: string): DOMRect => document.querySelector(sel)?.getBoundingClientRect() ?? new DOMRect();
        const name = document.createRange();
        name.selectNodeContents(document.querySelector('.cg-stage-pill b') ?? document.body);
        const pill = box('.cg-stage-pill b');
        const [left, right] = [name.getBoundingClientRect().left, name.getBoundingClientRect().right];
        const [from, to] = [Math.max(left, pill.left), Math.min(right, pill.right)];
        const label = document.createRange();
        label.selectNodeContents(document.querySelector('[data-cg-tab="boutique"]') ?? document.body);
        return [from - label.getBoundingClientRect().right, box('.cg-fever-pill .flame').left - to];
      });
      expect.soft(Math.min(...gaps), `stage ${stage}: room beside the name`).toBeGreaterThanOrEqual(3);
      if (stage === 3) await page.screenshot({ path: `qa-artifacts/sideways-name-${width}x${height}.png` });
    }
    await page.locator('[data-cg-tab="boutique"]').click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `qa-artifacts/sideways-boutique-${width}x${height}.png` });
    const shown = await page.evaluate(() => {
      const box = (el: Element | null): DOMRect => el?.getBoundingClientRect() ?? new DOMRect();
      const cards = [...document.querySelectorAll('.st-info')].map(box);
      return [...document.querySelectorAll('.cg-station')].map((st) => {
        const r = box(st.querySelector('.st-pedestal'));
        const above = cards.filter((c) => c.left < r.right - 2 && c.right > r.left + 2 && c.bottom > r.top + 1);
        const end = Math.min(r.bottom, ...above.filter((c) => c.bottom > r.bottom).map((c) => c.top));
        const start = Math.max(r.top, ...above.filter((c) => c.bottom <= r.bottom).map((c) => c.bottom));
        return Math.round(end - start);
      });
    });
    // The longest name, from the version without winter.
    const spill = await page.locator('[data-station="espresso"] .st-info b').evaluate((el) => {
      el.textContent = 'Espresso & Macaron Bar';
      return el.scrollWidth - el.clientWidth;
    });
    expect(spill).toBeLessThanOrEqual(1);
    expect(Math.min(...shown), `picture heights: ${shown.join()}`).toBeGreaterThanOrEqual(40);
  });
}

for (const [width, height] of [
  [568, 320],
  [667, 331],
  [844, 390],
] as const) {
  test(`a finger can hit every button of the settings card at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?cg=1');
    await expect(page.locator('.cg-tile')).toHaveCount(27);
    await page.locator('[data-act="pause"]').click();
    await page.waitForTimeout(400);
    const low = await page
      .locator('.card .cta-btn')
      .evaluateAll((list) => Math.min(...list.map((el) => el.getBoundingClientRect().height)));
    expect(low).toBeGreaterThanOrEqual(43);
    await page.screenshot({ path: `qa-artifacts/sideways-settings-${width}x${height}.png` });
  });
}
