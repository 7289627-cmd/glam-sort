import fs from 'node:fs';
import path from 'node:path';
import { zipSync } from 'fflate';

const ROOT = process.cwd();
const REL_DIR = path.join(ROOT, 'releases');
fs.mkdirSync(REL_DIR, { recursive: true });

function collectZipMap(dir, base = dir, acc = {}) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(base, full).replace(/\\/g, '/');
    if (entry.isDirectory()) collectZipMap(full, base, acc);
    else acc[rel] = new Uint8Array(fs.readFileSync(full));
  }
  return acc;
}

const bundles = [
  ['dist-crazygames-basic', 'busted-crazygames-basic.zip'],
  ['dist-crazygames', 'busted-crazygames-full.zip'],
  ['dist-itch', 'busted-itch.zip'],
];

for (const [srcDirName, zipName] of bundles) {
  const srcDir = path.join(ROOT, srcDirName);
  if (!fs.existsSync(srcDir)) {
    throw new Error(`Missing build directory: ${srcDirName}`);
  }
  const map = collectZipMap(srcDir);
  if (!map['index.html']) {
    throw new Error(`${srcDirName} does not have index.html at root!`);
  }
  const zipped = zipSync(map, { level: 6 });
  const outPath = path.join(REL_DIR, zipName);
  fs.writeFileSync(outPath, zipped);
  console.log(`[package] Wrote releases/${zipName} (${(zipped.length / 1024 / 1024).toFixed(2)} MB, ${Object.keys(map).length} files)`);
}
