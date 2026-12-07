import { expect, test } from '@playwright/test';

const MOCK_SDK_SCRIPT = `
window.__SDK_CALLS__ = [];
window.__DATA_BAG__ = {};
window.__SETTINGS_CBS__ = [];
window.CrazyGames = {
  SDK: {
    environment: 'crazygames',
    init: async () => { window.__SDK_CALLS__.push('init'); },
    game: {
      loadingStart: () => { window.__SDK_CALLS__.push('loadingStart'); },
      loadingStop: () => { window.__SDK_CALLS__.push('loadingStop'); },
      gameplayStart: () => { window.__SDK_CALLS__.push('gameplayStart'); },
      gameplayStop: () => { window.__SDK_CALLS__.push('gameplayStop'); },
      happytime: () => { window.__SDK_CALLS__.push('happytime'); },
      settings: { muteAudio: false },
      addSettingsChangeListener: (cb) => {
        window.__SETTINGS_CBS__.push(cb);
        window.addEventListener('mock-cg-mute', () => cb({ muteAudio: true }));
      }
    },
    ad: {
      hasAdblock: async () => false,
      requestAd: (type, cb) => {
        window.__SDK_CALLS__.push('ad:' + type);
        cb.adStarted && cb.adStarted();
        cb.adFinished && cb.adFinished();
      }
    },
    data: {
      getItem: (k) => window.__DATA_BAG__[k] ?? null,
      setItem: (k, v) => { window.__DATA_BAG__[k] = v; }
    },
    user: { addAuthListener: () => {} }
  }
};
`;

test('CrazyGames SDK lifecycle order, muteAudio sync, and initial payload <= 4 MB', async ({ page }) => {
  let bytes = 0;
  page.on('response', (res) => {
    const len = Number(res.headers()['content-length'] ?? 0);
    if (Number.isFinite(len)) bytes += len;
  });
  await page.addInitScript(MOCK_SDK_SCRIPT);
  await page.goto('/?qa=1&freeze=1');
  await expect(page.locator('.title-head h1')).toHaveText('BUSTED!');
  await page.locator('[data-act="startCase"][data-arg="manor"]').first().click();
  const initialBytes = bytes;
  expect(initialBytes).toBeLessThanOrEqual(4 * 1024 * 1024);
  await page.locator('[data-act="coldSkip"]').click();
  await page.locator('[data-act="pause"]').click();
  await page.locator('[data-act="resume"]').click();
  await page.evaluate(() => window.dispatchEvent(new Event('mock-cg-mute')));
  expect(await page.evaluate(() => window.__QA__?.audioMuted())).toBe(true);
  const log = await page.evaluate(() => window.__QA__?.sdkLog() ?? []);
  expect(log.slice(0, 6)).toEqual([
    'init',
    'loadingStart',
    'loadingStop',
    'gameplayStart',
    'gameplayStop',
    'gameplayStart',
  ]);
});
