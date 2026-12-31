import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ONLY = process.argv[2];
const TARGETS = ['dist-mobile', 'dist-crazygames-basic', 'dist-crazygames', 'dist-itch'].filter(
  (name) => ONLY === undefined || name === ONLY,
);
const MAX_MB = 12;
const MAX_FILES = 120;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

/** A browser shows a white page while a style file in the head is on its way. */
function verifyFirstColor(name, html) {
  const late = html.indexOf('rel="stylesheet"') > html.indexOf('<body>');
  if (name !== 'dist-mobile' && !late) throw Error(name + ' stays white until its style files have come');
}

function verifyStandalone(js, html) {
  if (!js.includes('cg-studio')) throw Error('dist-itch does not open the new edition');
  if (/\.requestAd(?:\?\.)?\(/.test(js)) throw Error('dist-itch can request ads');
  if (/(?:src|href)="(?:https?:)?\/\//.test(html)) throw Error('dist-itch loads something from another site');
}

/** Apps have gone out without their ad code before. This also holds what the stores and the law ask for. */
const APP_MUST_HAVE = [
  'requestTrackingAuthorization',
  'AdMob',
  '.initialize(',
  'initializeForTesting',
  'requestConsentInfo',
  'showConsentForm',
  'canRequestAds',
  'showPrivacyOptionsForm',
  'Privacy Options',
  'phone-privacy',
  'https://7289627-cmd.github.io/glam-sort/privacy-policy.html',
  'https://7289627-cmd.github.io/glam-sort/support.html',
  'maxAdContentRating',
  'tagForUnderAgeOfConsent',
  'AgeCheck',
  'Buzz',
];
function verifyApp(js, files) {
  for (const token of APP_MUST_HAVE) if (!js.includes(token)) throw Error('dist-mobile missing ' + token);
  if (!files.some((f) => f.endsWith('licenses.txt'))) throw Error('dist-mobile has no licenses.txt');
  if (!files.some((f) => f.endsWith('old-phone.html'))) throw Error('dist-mobile has no page for old phones');
}
function verifyBundle(name, files, html) {
  verifyFirstColor(name, html);
  const js = files
    .filter((f) => f.endsWith('.js'))
    .map((f) => fs.readFileSync(f, 'utf8'))
    .join('\n');
  if (name === 'dist-mobile') verifyApp(js, files);
  if (name.includes('crazygames')) {
    const requestsAds = /\.requestAd(?:\?\.)?\(/.test(js);
    if (requestsAds === name.endsWith('-basic')) throw Error(name + ' has incorrect ad request capability');
    if ((js + html).includes('privacy-policy.html')) throw Error(name + ' contains external policy link');
  }
  if (name === 'dist-itch') verifyStandalone(js, html);
}
function checkTarget(name) {
  const dir = path.join(ROOT, name);
  if (!fs.existsSync(dir)) throw Error('Missing build directory: ' + name);
  const files = walk(dir);
  const mb = files.reduce((acc, f) => acc + fs.statSync(f).size, 0) / 1024 / 1024;
  process.stdout.write(
    `[size] ${name}: ${files.length} files, ${mb.toFixed(2)} MB (limit: ${MAX_MB} MB / ${MAX_FILES} files)\n`,
  );
  let fail = 0;
  if (files.length > MAX_FILES || mb > MAX_MB) {
    console.error(`[size] FAIL: ${name} exceeds budget`);
    fail += 1;
  }
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  if (/src="\/assets|href="\/assets/.test(html)) {
    console.error(`[size] FAIL: ${name}/index.html contains absolute /assets path`);
    fail += 1;
  }
  if (name.includes('crazygames') && !html.includes('sdk.crazygames.com/crazygames-sdk-v3.js')) {
    console.error(`[size] FAIL: ${name}/index.html missing CrazyGames SDK v3 script tag`);
    fail += 1;
  }
  verifyBundle(name, files, html);
  return fail;
}

const failures = TARGETS.reduce((sum, name) => sum + checkTarget(name), 0);
if (failures > 0) process.exit(1);
