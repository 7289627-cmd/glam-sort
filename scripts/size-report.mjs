import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const targets = ['dist-crazygames-basic', 'dist-crazygames', 'dist-itch'];

function walk(dir) {
  let out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out = out.concat(walk(full));
    else out.push(full);
  }
  return out;
}

let fail = 0;
for (const t of targets) {
  const dir = path.join(ROOT, t);
  if (!fs.existsSync(dir)) continue;
  const files = walk(dir);
  const totalBytes = files.reduce((acc, f) => acc + fs.statSync(f).size, 0);
  const mb = totalBytes / 1024 / 1024;
  console.log(`[size] ${t}: ${files.length} files, ${mb.toFixed(2)} MB (limit: 40 MB / 1500 files)`);
  if (files.length > 1500 || mb > 40) {
    console.error(`[size] FAIL: ${t} exceeds budget!`);
    fail++;
  }
  // Check relative paths in index.html
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  if (/src="\/assets|href="\/assets/.test(html)) {
    console.error(`[size] FAIL: ${t}/index.html contains absolute /assets path!`);
    fail++;
  }
  if (t.includes('crazygames') && !html.includes('sdk.crazygames.com/crazygames-sdk-v3.js')) {
    console.error(`[size] FAIL: ${t}/index.html missing CrazyGames SDK v3 script tag!`);
    fail++;
  }
}

if (fail > 0) process.exit(1);
