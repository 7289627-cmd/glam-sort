import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

test.use({ hasTouch: true, viewport: { width: 844, height: 600 } });

/** The open tile that brings the tray closest to full without a match. */
const pick = (page: Page): Promise<{ uid: number; tray: number }> =>
  page.evaluate(() => {
    const s = window.__CG_QA__?.state();
    if (!s) throw Error('Missing QA');
    const free = [...document.querySelectorAll<HTMLButtonElement>('[data-tile]')].filter((b) => !b.disabled);
    const held = (uid: number): number => {
      const kind = s.tiles.find((t) => t.uid === uid)?.kind;
      return s.tray.filter((t) => t.kind === kind).length;
    };
    const [uid] = free.map((b) => Number(b.dataset['tile'])).sort((a, b) => held(a) - held(b));
    return { uid: uid ?? 0, tray: s.tray.length };
  });

test('the tap that fills the tray does not press the card that opens under it', async ({ page }) => {
  await page.goto('/?cg=1');
  const open = page.locator('[data-tile]:enabled');
  await expect(open.first()).toBeVisible();
  let next = await pick(page);
  while (next.tray < 6) {
    await page.locator(`[data-tile="${next.uid}"]`).dispatchEvent('pointerdown', { isPrimary: true, button: 0 });
    next = await pick(page);
  }
  const box = await page.locator(`[data-tile="${next.uid}"]`).boundingBox();
  if (!box) throw Error('Missing tile');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const finger = await page.context().newCDPSession(page);
  await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  const end = page.locator('[data-act="giveUp"]');
  await expect(end).toBeVisible();
  await expect(page.locator('.card.asleep')).toHaveCount(0);
  // Slide End Stage under the finger, wherever this board's last tile was.
  const under = await end.evaluate(
    (el, at) => {
      const card = el.closest<HTMLElement>('.card');
      if (card) card.style.cssText = 'overflow:visible;animation:none';
      const r = el.getBoundingClientRect();
      el.style.cssText = `position:relative;z-index:99;left:${at.x - r.x - r.width / 2}px;top:${at.y - r.y - r.height / 2}px`;
      window.addEventListener('click', () => (document.body.dataset['clicked'] = 'yes'), true);
      return document.elementFromPoint(at.x, at.y) === el;
    },
    { x, y },
  );
  expect(under).toBe(true);
  await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.locator('body')).toHaveAttribute('data-clicked', 'yes');
  await expect(end).toBeVisible();
  // A tap that starts on the button still works.
  await end.tap();
  await expect(page.locator('[data-act="restart"]')).toBeVisible();
});
