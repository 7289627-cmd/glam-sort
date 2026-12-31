import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function shot(page: Page, label: string): Promise<void> {
  await page.screenshot({ path: `qa-artifacts/astra-feel-${page.viewportSize()?.width ?? 0}-${label}.png` });
}
async function checkFit(page: Page): Promise<void> {
  const clipped = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll<HTMLElement>(
        '.cg-topbar button,.cg-stage-pill,.cg-tray-slot,.cg-tip,.card,.card button,.cg-boost,.cg-boost b,.cg-tabletop,.cg-stage',
      ),
    )
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.left < -1 ||
          r.right > innerWidth + 1 ||
          r.top < -1 ||
          r.bottom > innerHeight + 1 ||
          (!el.matches('.cg-boost') && el.scrollWidth > el.clientWidth + 2)
        );
      })
      .map((el) => el.className),
  );
  expect(clipped).toEqual([]);
}

async function firstMatch(page: Page): Promise<void> {
  await page.evaluate(() => {
    const qa = window.__CG_QA__;
    qa?.dispatch({ type: 'pick', tileUid: 1 });
    const anim = document.getAnimations().find((a) => a.id === 'flight');
    if (!anim) throw Error('Missing flight');
    anim.pause();
    anim.currentTime = 126;
  });
  await shot(page, 'mid-flight');
  await page.evaluate(() =>
    document
      .getAnimations()
      .find((a) => a.id === 'flight')
      ?.play(),
  );
  await page.waitForTimeout(250);
  const state = await page.evaluate(() => {
    const qa = window.__CG_QA__;
    if (!qa) throw Error('No QA');
    for (const uid of [2, 3, 4]) qa.dispatch({ type: 'pick', tileUid: uid });
    return [qa.state().cleared, qa.state().tray.length, document.querySelectorAll('[data-card]').length];
  });
  expect(state).toEqual([1, 1, 4]);
  await expect(page.locator('[data-card]')).toHaveCount(1);
  await expect(page.locator('[data-cg-left]')).toHaveText('1 / 9 matches');
  await page.waitForTimeout(950);
  await shot(page, 'match-progress');
}

async function clear(page: Page): Promise<void> {
  const result = await page.evaluate(() => {
    const qa = window.__CG_QA__;
    if (!qa) throw Error('No QA');
    for (let i = 5; i <= 27; i++) qa.dispatch({ type: 'pick', tileUid: i });
    return {
      visible: !!document.querySelector('.cg-clear-card'),
      kind: qa.state().modal.kind,
      stars: qa.state().save.stars,
    };
  });
  expect(result.kind).toBe('clear');
  expect(result.visible).toBe(false);
  await expect(page.locator('.cg-clear-card')).toBeVisible();
  await page.waitForTimeout(860);
  await checkFit(page);
  await shot(page, 'clear');
  await page.locator('[data-act=nextStage]').click();
  await expect(page.locator('[data-cg-stage-lbl]')).toHaveText('STAGE 2');
  expect(await page.evaluate(() => window.__CG_QA__?.state().save.stars)).toBe(result.stars);
}

async function tension(page: Page): Promise<void> {
  await page.evaluate(() => {
    const qa = window.__CG_QA__;
    if (!qa) throw Error('Missing QA');
    qa.dispatch({ type: 'startDaily', dayKey: '2026-12-12' });
    for (let i = 0; i < 6; i++) {
      const s = qa.state();
      const open = s.tiles.filter((t) => document.querySelector(`[data-tile="${t.uid}"]:enabled`) !== null);
      const next = open.find((t) => s.tray.filter((it) => it.kind === t.kind).length < 2);
      if (next) qa.dispatch({ type: 'pick', tileUid: next.uid });
    }
  });
  await expect(page.locator('.cg-tray-wrap.danger')).toBeVisible();
  await page.waitForTimeout(1450);
  const escape = await page.locator('.pair-glow:enabled').count();
  expect(await page.locator('.cg-boost-row.nudge').count()).toBe(escape > 0 ? 0 : 1);
  await checkFit(page);
  await shot(page, 'tension');
}

for (const [width, height] of [
  [1280, 720],
  [907, 510],
  [390, 844],
] as const) {
  test(`collector and rewards at ${width}x${height}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text());
    });
    await page.setViewportSize({ width, height });
    await page.goto('/?cg=1');
    await expect(page.locator('[data-cg-left]')).toHaveText('0 / 9 matches');
    await page.waitForTimeout(400);
    await checkFit(page);
    await firstMatch(page);
    await clear(page);
    await tension(page);
    await page.locator('[data-act=pause]').click();
    await page.locator('[data-act=music]').click();
    await expect(page.locator('[data-act=music]')).toHaveText('Music OFF');
    await expect(page.locator('[data-act=effects]')).toHaveText('SFX ON');
    await page.waitForTimeout(300);
    await checkFit(page);
    await shot(page, 'settings');
    expect(errors).toEqual([]);
  });
}

test('Magnet fans extra cards in seven wells, then restart cancels impact', async ({ page }) => {
  await page.goto('/?cg=1');
  await expect(page.locator('.cg-tile')).toHaveCount(27);
  const result = await page.evaluate(() => {
    const qa = window.__CG_QA__;
    if (!qa) throw Error('Missing QA');
    for (let d = 1; d <= 28; d++) {
      qa.dispatch({ type: 'startDaily', dayKey: `2026-12-${String(d).padStart(2, '0')}` });
      for (let i = 0; i < 6; i++) {
        const s = qa.state();
        const taken = new Set(s.tray.map((c) => c.kind));
        const next = s.tiles.find(
          (t) => !taken.has(t.kind) && document.querySelector(`[data-tile="${t.uid}"]:enabled`) !== null,
        );
        if (next) qa.dispatch({ type: 'pick', tileUid: next.uid });
      }
      if (qa.state().tray.length === 6) break;
    }
    const early = document.querySelector('.cg-boost-row.nudge');
    qa.dispatch({ type: 'tick', dt: 1.25 });
    return [!!early, !!document.querySelector('.cg-boost-row.nudge')];
  });
  expect(result).toEqual([false, true]);
  const sizes = await page.evaluate(() => {
    const qa = window.__CG_QA__;
    qa?.dispatch({ type: 'booster', id: 'magnet' });
    return [
      qa?.state().tray.length,
      document.querySelectorAll('[data-card]').length,
      document.querySelectorAll('[data-tray]').length,
    ];
  });
  expect(sizes).toEqual([5, 8, 7]);
  await page.evaluate(() => window.__CG_QA__?.dispatch({ type: 'restart' }));
  await page.waitForTimeout(625);
  await expect(page.locator('[data-card],.cg-clear-card,.surge')).toHaveCount(0);
  await expect(page.locator('[data-score]')).toHaveText('0');
});

test('reduced motion presents rewards immediately and skips the animation queue', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?cg=1');
  await expect(page.locator('.cg-tile')).toHaveCount(27);
  const instant = await page.evaluate(() => {
    const qa = window.__CG_QA__;
    if (!qa) throw Error('No QA');
    // With a finished boutique the card shows the score.
    const boutique = { chandelier: 3, espresso: 3, perfume: 3, handbag: 3, vanity: 3, crown: 3 };
    qa.dispatch({ type: 'adoptSave', save: { ...qa.state().save, boutique } });
    for (let i = 1; i <= 27; i++) qa.dispatch({ type: 'pick', tileUid: i });
    return document.querySelector('.cg-clear-card .win-score')?.textContent;
  });
  expect(instant).toBe('+3,030');
  await expect(page.locator('.flying-star,[data-card]')).toHaveCount(0);
});

test('grouping and Undo slide the same collector card in opposite directions', async ({ page }) => {
  await page.goto('/?cg=1');
  await expect(page.locator('.cg-tile')).toHaveCount(27);
  const result = await page.evaluate(() => {
    const qa = window.__CG_QA__;
    if (!qa) throw Error('No QA');
    qa.dispatch({ type: 'pick', tileUid: 1 });
    const other = qa
      .state()
      .tiles.find((t) => t.kind !== 'latte' && document.querySelector(`[data-tile="${t.uid}"]:enabled`) !== null);
    if (!other) throw Error('Missing second kind');
    qa.dispatch({ type: 'pick', tileUid: other.uid });
    const card = document.querySelector<HTMLElement>(`[data-card="${other.uid}"]`);
    if (!card) throw Error('Missing card');
    const x = card.offsetLeft;
    qa.dispatch({ type: 'pick', tileUid: 2 });
    const slide = card.getAnimations().find((a) => a.id === 'slide');
    slide?.finish();
    const grouped = card.offsetLeft;
    qa.dispatch({ type: 'booster', id: 'undo' });
    return [
      !!slide,
      grouped > x,
      card.isConnected,
      card.offsetLeft === x,
      card.getAnimations().some((a) => a.id === 'slide'),
    ];
  });
  expect(result).toEqual([true, true, true, true, true]);
});
