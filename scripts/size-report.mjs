import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TARGETS = ['dist-crazygames-basic', 'dist-crazygames', 'dist-itch'];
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

function checkTarget(name) {
  const dir = path.join(ROOT, name);
  if (!fs.existsSync(dir)) return 0;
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
  return fail;
}

const failures = TARGETS.reduce((sum, name) => sum + checkTarget(name), 0);
if (failures > 0) process.exit(1);
