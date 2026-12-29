import './size-report.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { zipSync } from 'fflate';

const ROOT = process.cwd();
const REL_DIR = path.join(ROOT, 'releases');
const BUNDLES = [
  ['dist-crazygames-basic', 'glam-sort-crazygames-basic.zip'],
  ['dist-crazygames', 'glam-sort-crazygames-full.zip'],
  ['dist-itch', 'glam-sort-itch.zip'],
].filter(([dir]) => process.argv[2] === undefined || dir === process.argv[2]);

function collectZipMap(dir, base, acc) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(base, full).replace(/\\/g, '/');
    if (entry.isDirectory()) collectZipMap(full, base, acc);
    else acc[rel] = new Uint8Array(fs.readFileSync(full));
  }
  return acc;
}

fs.mkdirSync(REL_DIR, { recursive: true });
for (const [srcDirName, zipName] of BUNDLES) {
  const srcDir = path.join(ROOT, srcDirName);
  if (!fs.existsSync(srcDir)) throw new Error(`Missing build directory: ${srcDirName}`);
  const map = collectZipMap(srcDir, srcDir, {});
  if (!map['index.html']) throw new Error(`${srcDirName} missing index.html at root`);
  const zipped = zipSync(map, { level: 6 });
  fs.writeFileSync(path.join(REL_DIR, zipName), zipped);
  const mb = (zipped.length / 1024 / 1024).toFixed(2);
  process.stdout.write(`[package] Wrote releases/${zipName} (${mb} MB, ${Object.keys(map).length} files)\n`);
}
