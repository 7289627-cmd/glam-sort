// How long a phone waits for GLAM SORT, and how smooth it is. Old and new builds run by turns on this PC, hidden and silent.
//   node scripts/speed/measure.mjs <old build> <new build> [--pairs 5] [--net bad|good] [--size 390x844] [--stage 10] [--h2]
//     --portal 1500 makes the stand-in for the CrazyGames script need 1500 ms to start instead of 300
//   node scripts/speed/measure.mjs <old build> <new build> --fly      frames while tiles fly, instead of the start
// Chrome's own throttling plays the phone: bad is 1.6 Mbit/s with 150 ms, good is 10 Mbit/s with 60 ms, processor 4x slower.
// Bytes and requests do not depend on how busy this PC is. Trust those first, and the medians of the seconds after that.
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { flyTiles, watchStart } from './probe.mjs';
import { serveBuild } from './serve.mjs';

const { values: opt, positionals: builds } = parseArgs({
  allowPositionals: true,
  options: {
    pairs: { type: 'string', default: '5' },
    net: { type: 'string', default: 'bad' },
    size: { type: 'string', default: '390x844' },
    stage: { type: 'string', default: '1' },
    portal: { type: 'string', default: '300' },
    h2: { type: 'boolean', default: false },
    fly: { type: 'boolean', default: false },
  },
});
const NETS = { bad: [1.6e6 / 8, 150], good: [10e6 / 8, 60] };
const [speed, latency] = NETS[opt.net];
const [width, height] = opt.size.split('x').map(Number);
const SAVE = { unlockedStage: Number(opt.stage), stars: 12, totalStarsEarned: 20, bestScore: 9000 };

async function openPhone(browser) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  if (SAVE.unlockedStage > 1) {
    await page.addInitScript((s) => localStorage.setItem('glam_sort_cg_save_v9', s), JSON.stringify(SAVE));
  }
  await page.addInitScript(watchStart);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('Network.enable');
  if (!opt.fly) {
    const net = { offline: false, latency, downloadThroughput: speed, uploadThroughput: speed };
    await cdp.send('Network.emulateNetworkConditions', net);
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  return { context, page, cdp };
}

function countBytes(cdp) {
  const asked = [];
  const got = [];
  cdp.on('Network.requestWillBeSent', (e) => asked.push([e.timestamp, e.request.url]));
  cdp.on('Network.dataReceived', (e) => got.push([e.timestamp, e.encodedDataLength]));
  return (ms) => {
    const end = (asked[0]?.[0] ?? 0) + ms / 1000;
    const kb = got.filter(([at]) => at <= end).reduce((sum, [, n]) => sum + n, 0) / 1000;
    // Over HTTP/2 Chrome does not say how much has arrived until a file is complete.
    if (opt.h2) return { requests: asked.filter(([at]) => at <= end).length };
    return {
      kb,
      requests: asked.filter(([at]) => at <= end).length,
      totalKb: got.reduce((s, [, n]) => s + n, 0) / 1000,
    };
  };
}

const busy = async (cdp) =>
  (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value * 1000;

async function measureStart(phone, url) {
  const until = countBytes(phone.cdp);
  phone.page.on('pageerror', (e) => console.warn(e.stack));
  await phone.page.goto(url, { waitUntil: 'commit' });
  await phone.page.waitForFunction(() => globalThis.__speed?.answer > 0, undefined, { polling: 50, timeout: 90_000 });
  await phone.page.waitForFunction(() => globalThis.__speed?.all > 0, undefined, { polling: 50, timeout: 90_000 });
  await phone.page.waitForLoadState('networkidle');
  const s = await phone.page.evaluate(() => globalThis.__speed);
  return { ...s, ...until(s.ready), main: await busy(phone.cdp) };
}

async function measureFlight(phone, url) {
  await phone.page.goto(url, { waitUntil: 'networkidle' });
  await phone.page.waitForFunction(() => globalThis.__speed?.all > 0);
  await phone.page.waitForTimeout(1500);
  const before = await busy(phone.cdp);
  const flight = await phone.page.evaluate(flyTiles);
  return { ...flight, main: (await busy(phone.cdp)) - before };
}

async function once(browser, url) {
  const phone = await openPhone(browser);
  try {
    return await (opt.fly ? measureFlight : measureStart)(phone, url);
  } finally {
    await phone.context.close();
  }
}

const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

const args = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'];
const browser = await chromium.launch({ channel: 'chromium', args });
const sites = await Promise.all(builds.map((dir) => serveBuild(dir, opt.h2, Number(opt.portal))));
const runs = sites.map(() => []);
try {
  for (let i = 0; i < Number(opt.pairs); i += 1) {
    const order = sites.map((_, n) => (i % 2 === 0 ? n : sites.length - 1 - n));
    for (const n of order) runs[n].push(await once(browser, sites[n].url));
  }
} finally {
  await browser.close();
  sites.forEach((site) => site.close());
}
console.warn(
  `${opt.fly ? 'flight' : opt.net} ${opt.size} stage ${opt.stage}${opt.h2 ? ' h2' : ''}, medians of ${opt.pairs}`,
);
for (const key of Object.keys(runs[0][0])) {
  const cells = runs.map((r) => {
    const all = r.map((x) => x[key]);
    return `${median(all).toFixed(0)} (${Math.min(...all).toFixed(0)}-${Math.max(...all).toFixed(0)})`;
  });
  console.warn(key.padEnd(10), cells.map((c) => c.padStart(22)).join(''));
}
