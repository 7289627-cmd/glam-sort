import fs from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

const LOUPE_IDS = new Set(['lavender-sprig', 'pearl-cufflink']);
fs.mkdirSync('qa-artifacts', { recursive: true });

function lensFor(id: string, dark: boolean): 'off' | 'loupe' | 'uv' {
  if (dark) return 'uv';
  return LOUPE_IDS.has(id) ? 'loupe' : 'off';
}

async function setLensAt(page: Page, lens: 'loupe' | 'uv', id: string): Promise<void> {
  await page.evaluate(
    ([l, z]) => {
      const qa = window.__QA__;
      const p = qa?.zoneAt(z);
      const r = document.querySelector('canvas')?.getBoundingClientRect();
      if (!qa || !p || !r) return;
      qa.dispatch({
        type: 'hunt',
        a: { kind: 'lens', lens: { kind: l, at: { x: (p.x - r.left) / r.width, y: (p.y - r.top) / r.height } } },
      });
    },
    [lens, id] as const,
  );
}

async function clearHunt(page: Page, dark: boolean): Promise<void> {
  const targets = await page.evaluate(() => {
    const s = window.__QA__?.state();
    return s?.screen.kind === 'run' && s.screen.run.play.kind === 'hunt' ? s.screen.run.play.hunt.targets : [];
  });
  for (const id of targets) {
    const lens = lensFor(id, dark);
    if (lens !== 'off') await setLensAt(page, lens, id);
    const pt = await page.evaluate((z) => window.__QA__?.zoneAt(z), id);
    expect(pt, `zone ${id}`).not.toBeNull();
    if (pt) await page.mouse.click(pt.x, pt.y);
  }
}

async function labMovesLeft(page: Page): Promise<number | null> {
  return page.evaluate(() => {
    const s = window.__QA__?.state();
    return s?.screen.kind === 'run' && s.screen.run.play.kind === 'lab' ? s.screen.run.play.lab.movesLeft : null;
  });
}

async function trySwapOnce(page: Page): Promise<boolean> {
  const before = await labMovesLeft(page);
  if (before === null) return true;
  for (let i = 0; i < 49; i += 1) {
    for (const j of i % 7 < 6 ? [i + 1, i + 7] : [i + 7]) {
      if (j >= 49) continue;
      await page.evaluate(([a, b]) => window.__QA__?.dispatch({ type: 'lab', a: { kind: 'swap', a, b } }), [
        i,
        j,
      ] as const);
      const after = await labMovesLeft(page);
      if (after === null) return true;
      if (after < before) return false;
    }
  }
  return false;
}

async function useUvPrismOnVial(page: Page): Promise<void> {
  const pair = await page.evaluate(() => {
    const s = window.__QA__?.state();
    if (s?.screen.kind !== 'run' || s.screen.run.play.kind !== 'lab') return null;
    const v = s.screen.run.play.lab.grid.findIndex((t) => t?.kind === 'gem' && t.gem === 'vial');
    if (v < 0) return null;
    return [v % 7 < 6 ? v + 1 : v - 1, v] as const;
  });
  if (!pair) return;
  await page.evaluate(([p, v]) => {
    window.__QA__?.dispatch({ type: 'lab', a: { kind: 'arm', skill: 'uv' } });
    window.__QA__?.dispatch({ type: 'lab', a: { kind: 'aim', cell: p } });
    window.__QA__?.dispatch({ type: 'lab', a: { kind: 'swap', a: p, b: v } });
  }, pair);
}

async function solveLabViaSwaps(page: Page): Promise<void> {
  await useUvPrismOnVial(page);
  await useUvPrismOnVial(page);
  for (let step = 0; step < 25; step += 1) {
    if (await trySwapOnce(page)) return;
  }
}

async function solveTumbler(page: Page): Promise<void> {
  for (let k = 0; k < 240; k += 1) {
    const done = await page.evaluate(() => {
      const qa = window.__QA__;
      const s = qa?.state();
      if (!qa || s?.screen.kind !== 'run' || s.screen.run.play.kind !== 'examine') return true;
      const m = s.screen.run.play.mini;
      if (m.game !== 'tumbler') return true;
      const norm = ((m.deg[m.ring] % 360) + 360) % 360;
      if (Math.min(norm, 360 - norm) <= 10) qa.dispatch({ type: 'mini', a: { kind: 'stop' } });
      return false;
    });
    if (done) return;
    await page.waitForTimeout(25);
  }
}

test('full Case 1 Manor playthrough: cold open -> hunt -> dust -> lab -> UV -> tumbler -> BUSTED!', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?qa=1&freeze=1');
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'qa-artifacts/01-title.png' });
  await page.locator('[data-act="startCase"][data-arg="manor"]').first().click();
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'qa-artifacts/02-coldopen.png' });
  await page.locator('[data-act="coldSkip"]').click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'qa-artifacts/03-dayhunt.png' });
  await clearHunt(page, false);
  await expect(page.locator('.mini-card')).toBeVisible();
  await page.screenshot({ path: 'qa-artifacts/04-dust.png' });
  await page.evaluate(() =>
    window.__QA__?.dispatch({ type: 'mini', a: { kind: 'brush', cells: Array.from({ length: 160 }, (_, i) => i) } }),
  );
  await expect(page.locator('.lab-wrap')).toBeVisible();
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'qa-artifacts/05-lab.png' });
  await solveLabViaSwaps(page);
  await expect(page.locator('.top-meta')).toContainText('BLACKLIGHT HUNT');
  await page.locator('[data-act="skill"][data-arg="uv"]').click();
  await page.mouse.move(760, 290);
  await page.waitForTimeout(120);
  await page.screenshot({ path: 'qa-artifacts/06-blacklight.png' });
  await clearHunt(page, true);
  await expect(page.locator('.mini-card')).toBeVisible();
  await page.screenshot({ path: 'qa-artifacts/07-tumbler.png' });
  await solveTumbler(page);
  await expect(page.locator('.deduce-box')).toBeVisible();
  await page.screenshot({ path: 'qa-artifacts/08-deduce.png' });
  await page.locator('[data-act="focusAccuse"][data-arg="3"]').click();
  await page.locator('[data-act="confirmAccuse"][data-arg="3"]').click();
  await expect(page.locator('.stamp')).toHaveText('BUSTED!');
  await page.screenshot({ path: 'qa-artifacts/09-result.png' });
});
