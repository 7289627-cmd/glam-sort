/* What the App Store, Google and the law ask of the apps. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { calls, clearStage, count, fillTray, openPhone } from './phone-bridge';

test.use({ viewport: { width: 390, height: 844 } });

const adsReady = (page: Page): Promise<void> => expect.poll(() => count(page, 'initialize')).toBe(1);
const adRules = (page: Page): Promise<unknown> =>
  page.evaluate(() => window.__BRIDGE__?.calls.find((c) => c.method === 'initialize')?.options);

const keepsNoAge = async (page: Page): Promise<void> => {
  const kept = await page.evaluate(() => JSON.stringify(window.localStorage));
  expect(kept, 'the answer is not saved').not.toMatch(/child|teen|"age/i);
};

test('A child: no ads, no questions about them, and going on is free', async ({ page }) => {
  await openPhone(page, { age: 'child', consent: 'fine' });
  await expect.poll(() => calls(page)).toEqual(['ask']);
  await fillTray(page);
  await expect(page.locator('[data-act="reviveFree"]')).toBeVisible();
  expect(await calls(page)).toEqual(['ask']);
  await expect(page.locator('html')).not.toHaveAttribute('data-privacy', 'options');
  await keepsNoAge(page);
});

for (const age of ['teen', 'broken'] as const) {
  test(`Age ${age}: no tracking question, and ads only with the rules for under 18`, async ({ page }) => {
    await openPhone(page, { age, consent: 'fine' });
    await adsReady(page);
    expect(await calls(page)).toEqual(['ask', 'requestConsentInfo', 'initialize']);
    expect(await adRules(page)).toEqual({
      initializeForTesting: true,
      maxAdContentRating: 'General',
      tagForUnderAgeOfConsent: true,
    });
    await keepsNoAge(page);
  });
}

test('No answer about the age yet: the game runs, without ads or other questions, and going on is free', async ({
  page,
}) => {
  await openPhone(page, { age: 'silent', consent: 'fine' });
  await expect.poll(() => calls(page)).toEqual(['ask']);
  await fillTray(page);
  await expect(page.locator('[data-act="reviveFree"]')).toBeVisible();
  expect(await calls(page)).toEqual(['ask']);
});

for (const age of ['adult', 'unknown'] as const) {
  test(`Age ${age}: the same questions as before, and only ads made for everyone`, async ({ page }) => {
    await openPhone(page, { age, consent: 'fine' });
    await adsReady(page);
    expect(await calls(page)).toEqual([
      'ask',
      'trackingAuthorizationStatus',
      'requestTrackingAuthorization',
      'requestConsentInfo',
      'initialize',
    ]);
    expect(await adRules(page)).toEqual({ initializeForTesting: true, maxAdContentRating: 'General' });
  });
}

test('Android: every ad request is marked as being for a child, and under 13 there are no ads', async ({ page }) => {
  for (const age of ['teen', 'unknown', 'adult', 'broken'] as const) {
    await openPhone(page, { platform: 'android', age, consent: 'fine' });
    await adsReady(page);
    expect(await calls(page)).toEqual(['ask', 'requestConsentInfo', 'initialize']);
    expect(await adRules(page)).toEqual({
      initializeForTesting: true,
      maxAdContentRating: 'General',
      tagForChildDirectedTreatment: true,
    });
  }
  await openPhone(page, { platform: 'android', age: 'child', consent: 'fine' });
  await expect.poll(() => calls(page)).toEqual(['ask']);
  await keepsNoAge(page);
});

test('A phone whose browser part is too old gets a page that says what to update', async ({ page }) => {
  await page.goto('/phone/old-phone.html');
  await expect(page.getByRole('heading')).toHaveText('One update, then you can play');
  await expect(page.getByRole('link')).toHaveAttribute('href', /play\.google\.com.*com\.google\.android\.webview/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({ path: 'qa-artifacts/old-phone.png' });
});

test('Settings has a way to report a bad ad, as Apple asks of every app with ads', async ({ page }) => {
  await openPhone(page);
  await page.locator('[data-act="pause"]').click();
  const report = page.getByRole('link', { name: 'Report an Ad' });
  await expect(report).toBeVisible();
  await expect(report).toHaveAttribute('href', /^https:.*\/support\.html$/);
});

test('The licences of the parts made by others travel with the app', async ({ page }) => {
  const text = await (await page.request.get('/phone/licenses.txt')).text();
  for (const words of ['@capacitor/ios', '@webview-native-ui/engine', 'MIT License', 'SIL OPEN FONT LICENSE'])
    expect(text).toContain(words);
});

test('An ad between stages that never loads does not stand in the way of the reward', async ({ page }) => {
  await openPhone(page, { consent: 'fine', between: 'stuck' });
  await adsReady(page);
  for (let stage = 1; stage <= 5; stage += 1) {
    await clearStage(page);
    await page.evaluate(() => window.__CG_QA__?.dispatch({ type: 'nextStage' }));
  }
  await fillTray(page);
  await page.locator('[data-act="reviveAd"]').click();
  await expect(page.locator('.modal-backdrop')).toHaveCount(0);
  await expect(page.getByText('this one is on us')).toBeVisible();
});
