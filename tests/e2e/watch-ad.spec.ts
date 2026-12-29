import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

type AdCalls = Readonly<{ adStarted?: () => void; adFinished?: () => void; adError?: () => void }>;

// A portal whose ads wait for a "portal-ad" event that says what happens next.
async function openWithSlowAds(page: Page, cg: boolean): Promise<void> {
  await page.addInitScript(() => {
    const requestAd = (_: string, calls: AdCalls): void => {
      const answer = (e: Event): void => {
        const next: unknown = e instanceof CustomEvent ? e.detail : '';
        if (next === 'start') calls.adStarted?.();
        else window.removeEventListener('portal-ad', answer);
        if (next === 'finish') calls.adFinished?.();
        if (next === 'fail') calls.adError?.();
      };
      window.addEventListener('portal-ad', answer);
    };
    Object.assign(window, { CrazyGames: { SDK: { init: () => Promise.resolve(), ad: { requestAd } } } });
  });
  await page.goto(cg ? '/?cg=1' : '/');
  if (!cg) await page.locator('[data-act="play"]').click();
  await expect
    .poll(() => page.evaluate(() => (window.__CG_QA__ ?? window.__QA__)?.sdkLog() ?? []))
    .toContain('loadingStop');
  await expect(page.locator('[data-tile]').first()).toBeVisible();
}

const portalAd = (page: Page, next: 'start' | 'finish' | 'fail'): Promise<void> =>
  page.evaluate((detail) => void window.dispatchEvent(new CustomEvent('portal-ad', { detail })), next);
const look = (page: Page): Promise<unknown> =>
  page.evaluate(() => {
    const s = (window.__CG_QA__ ?? window.__QA__)?.state();
    return { tray: s?.tray.length, card: s?.modal.kind, frozen: s?.adPlaying };
  });

async function fillTray(page: Page): Promise<void> {
  await page.evaluate(() => {
    const qa = window.__CG_QA__ ?? window.__QA__;
    for (let i = 0; i < 30 && qa?.state().modal.kind === 'none'; i += 1) {
      const s = qa.state();
      const held = (kind: string): number => s.tray.filter((t) => t.kind === kind).length;
      const next = s.tiles.find(
        (t) => held(t.kind) < 2 && document.querySelector(`[data-tile="${t.uid}"]:enabled`) !== null,
      );
      if (next) qa.dispatch({ type: 'pick', tileUid: next.uid });
      else break;
    }
  });
  expect(await look(page)).toEqual({ tray: 7, card: 'revive', frozen: false });
}

for (const cg of [true, false]) {
  test(`WATCH AD pays only for an ad that was watched (cg=${String(cg)})`, async ({ page }) => {
    await openWithSlowAds(page, cg);
    if (cg) await page.locator('[data-cg-tab="daily"]').click();
    await fillTray(page);
    const watch = page.locator('[data-act="reviveAd"]');
    const notice = page.locator('[data-notice]');
    await watch.click();
    await expect(notice).toHaveText('Getting your ad ready…');
    expect(await look(page)).toEqual({ tray: 7, card: 'revive', frozen: false });
    await portalAd(page, 'fail');
    await expect(notice).toHaveText(/^No ad right now/);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `qa-artifacts/play-no-ad-${cg ? 'cg' : 'classic'}.png` });
    expect(await look(page)).toEqual({ tray: 7, card: 'revive', frozen: false });
    await watch.click();
    await portalAd(page, 'start');
    expect(await look(page)).toEqual({ tray: 7, card: 'revive', frozen: true });
    await portalAd(page, 'finish');
    expect(await look(page)).toEqual({ tray: 4, card: 'none', frozen: false });
  });
}
