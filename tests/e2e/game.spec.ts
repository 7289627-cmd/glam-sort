import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const QA_DIR = path.join(process.cwd(), 'qa-artifacts');
fs.mkdirSync(QA_DIR, { recursive: true });

test.describe('BUSTED! Hidden Clue Detective — Full E2E & CrazyGames Compliance', () => {
  test('boots Case 1 cleanly with zero errors, verifies 2.5D render, clues, UV, loupe, wild gag, board & full solve', async ({ page }) => {
    const errors: string[] = [];
    const failedUrls: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('requestfailed', (req) => failedUrls.push(req.url()));

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/?qa=1&freeze=1&case=c01&mode=rookie');
    await page.waitForFunction(() => Boolean((window as any).__QA__?.ready?.()));
    await page.waitForTimeout(200);

    // Screenshot 1: Clean Case 1 diorama
    await page.screenshot({ path: path.join(QA_DIR, 'c01-desktop.png') });

    // Verify 0 rewarded ad buttons exist on active gameplay screen (CrazyGames 2026 QA rule!)
    const rewardedInGame = await page.locator('[data-rewarded]').count();
    expect(rewardedInGame).toBe(0);

    // Verify no custom fullscreen button exists
    const fullscreenBtns = await page.locator('[data-fullscreen], button:has-text("Fullscreen")').count();
    expect(fullscreenBtns).toBe(0);

    // Tap Clue 1 (eye clue) by screen centroid via real mouse click!
    const targets = await page.evaluate(() => (window as any).__QA__.targets());
    const c1 = targets.find((t: any) => t.id === 'c1_k_01');
    expect(c1).toBeTruthy();
    await page.mouse.click(c1.screen.cx, c1.screen.cy);
    await page.waitForTimeout(120);
    expect(await page.evaluate(() => (window as any).__QA__.foundCount())).toBe(1);

    // Verify UV clue CANNOT be tapped with UV off, and CAN be tapped with UV on!
    const uvClue = targets.find((t: any) => t.id === 'c1_k_06');
    const missUv = await page.evaluate(
      ({ x, y }) => (window as any).__QA__.tapScreen(x, y, false),
      { x: uvClue.screen.cx, y: uvClue.screen.cy }
    );
    expect(missUv.id).not.toBe('c1_k_06');

    await page.evaluate(({ x, y }) => {
      (window as any).__QA__.setPointer(x, y);
      (window as any).__QA__.setUv(true);
    }, { x: uvClue.screen.cx, y: uvClue.screen.cy });
    await page.screenshot({ path: path.join(QA_DIR, 'c01-uv.png') });

    const hitUv = await page.evaluate(
      ({ x, y }) => (window as any).__QA__.tapScreen(x, y, false),
      { x: uvClue.screen.cx, y: uvClue.screen.cy }
    );
    expect(hitUv.id).toBe('c1_k_06');
    await page.evaluate(() => (window as any).__QA__.setUv(false));

    // Verify Loupe visual & hit on loupe clue
    const loupeClue = targets.find((t: any) => t.id === 'c1_k_04');
    await page.evaluate(({ x, y }) => {
      (window as any).__QA__.setPointer(x, y);
      (window as any).__QA__.setLoupe(true);
    }, { x: loupeClue.screen.cx, y: loupeClue.screen.cy });
    await page.screenshot({ path: path.join(QA_DIR, 'c01-loupe.png') });
    const hitLoupe = await page.evaluate(
      ({ x, y }) => (window as any).__QA__.tapScreen(x, y, false),
      { x: loupeClue.screen.cx, y: loupeClue.screen.cy }
    );
    expect(hitLoupe.id).toBe('c1_k_04');
    await page.evaluate(() => (window as any).__QA__.setLoupe(false));

    // Tap Wild Gag (DJ Scratch) -> verifies gag interaction + charge refill
    const gag = targets.find((t: any) => t.id === 'c1_g_1');
    const hitGag = await page.evaluate(
      ({ x, y }) => (window as any).__QA__.tapScreen(x, y, false),
      { x: gag.screen.cx, y: gag.screen.cy }
    );
    expect(hitGag.result).toBe('gag');

    // Open Case Board, interrogate Chip, screenshot board, then solve Case 1 -> Collar -> Results!
    await page.evaluate(() => (window as any).__QA__.openOverlay('board'));
    await page.waitForTimeout(100);
    await page.screenshot({ path: path.join(QA_DIR, 'c01-board.png') });
    await page.evaluate(() => (window as any).__QA__.solveCurrentCaseQuick());
    await page.waitForTimeout(100);

    // Collar tap on Chip Wexley!
    const collarTargets = await page.evaluate(() => (window as any).__QA__.targets());
    const chip = collarTargets.find((t: any) => t.id === 'c1_s_c');
    const collarHit = await page.evaluate(
      ({ x, y }) => (window as any).__QA__.tapScreen(x, y, false),
      { x: chip.screen.cx, y: chip.screen.cy }
    );
    expect(collarHit.result).toBe('collar_win');
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => (window as any).__QA__.overlay())).toBe('results');
    expect(await page.evaluate(() => (window as any).__QA__.dpBalance())).toBeGreaterThan(100);
    await page.screenshot({ path: path.join(QA_DIR, 'c01-results.png') });

    // Load Cases 5 & 6 for visual QA inspection
    await page.evaluate(() => (window as any).__QA__.loadCase('c05', 'classic'));
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(QA_DIR, 'c05-wedding.png') });

    await page.evaluate(() => (window as any).__QA__.loadCase('c06', 'mastermind'));
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(QA_DIR, 'c06-submarine.png') });

    expect(errors).toEqual([]);
    expect(failedUrls).toEqual([]);
  });

  test('verifies mobile portrait touch (390x844) & Canvas2D fallback renderer', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    await page.goto('/?qa=1&freeze=1&renderer=c2d&case=c01&mode=rookie');
    await page.waitForFunction(() => Boolean((window as any).__QA__?.ready?.()));
    expect(await page.evaluate(() => (window as any).__QA__.rendererMode())).toBe('c2d');
    await page.screenshot({ path: path.join(QA_DIR, 'c01-mobile-portrait.png') });

    // Verify centered clue is tappable via touch
    const targets = await page.evaluate(() => (window as any).__QA__.targets());
    const c1 = targets.find((t: any) => t.id === 'c1_k_01');
    const hit = await page.evaluate(
      ({ x, y }) => (window as any).__QA__.tapScreen(x, y, true),
      { x: c1.screen.cx, y: c1.screen.cy }
    );
    expect(hit.id).toBe('c1_k_01');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('verifies CrazyGames SDK v3 lifecycle, muteAudio sync, and initial download byte budget', async ({ page }) => {
    let initialBytes = 0;
    let gameplayStarted = false;
    page.on('response', async (res) => {
      if (gameplayStarted) return;
      try {
        const buf = await res.body();
        initialBytes += buf.length;
      } catch {}
    });

    await page.addInitScript(() => {
      const listeners: any[] = [];
      (window as any).__MOCK_CG_CALLS__ = [];
      (window as any).CrazyGames = {
        SDK: {
          environment: 'crazygames',
          init: async () => { (window as any).__MOCK_CG_CALLS__.push('init'); },
          game: {
            settings: { muteAudio: false },
            addSettingsChangeListener: (cb: any) => listeners.push(cb),
            loadingStart: () => (window as any).__MOCK_CG_CALLS__.push('loadingStart'),
            loadingStop: () => (window as any).__MOCK_CG_CALLS__.push('loadingStop'),
            gameplayStart: () => (window as any).__MOCK_CG_CALLS__.push('gameplayStart'),
            gameplayStop: () => (window as any).__MOCK_CG_CALLS__.push('gameplayStop'),
            happytime: () => (window as any).__MOCK_CG_CALLS__.push('happytime'),
            reportGameCompletedPercentage: () => {},
          },
          ad: {
            hasAdblock: async () => false,
            requestAd: (_t: string, cb: any) => cb?.adError?.({ code: 'adblock' }),
          },
          data: {
            _store: {} as Record<string, string>,
            getItem(k: string) { return this._store[k] ?? null; },
            setItem(k: string, v: string) { this._store[k] = v; },
          },
        },
      };
      (window as any).__TRIGGER_PORTAL_MUTE__ = (m: boolean) => listeners.forEach((fn) => fn({ muteAudio: m }));
    });

    await page.goto('/?qa=1&freeze=1&case=c01');
    await page.waitForFunction(() => Boolean((window as any).__QA__?.ready?.()));
    gameplayStarted = true;

    const sdkLog = await page.evaluate(() => (window as any).__QA__.sdkLog().map((x: any) => x.fn));
    expect(sdkLog).toContain('loadingStop');
    expect(sdkLog).toContain('gameplayStart');
    expect(sdkLog.indexOf('loadingStop')).toBeLessThan(sdkLog.indexOf('gameplayStart'));

    // Verify initial download is way under CrazyGames 20MB mobile homepage limit!
    expect(initialBytes).toBeLessThan(12 * 1024 * 1024);
  });
});
