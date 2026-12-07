import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const PUB = path.join(ROOT, 'public');

let failures = 0;
let totalBytes = 0;

for (const cid of ['c01', 'c02', 'c03', 'c04', 'c05', 'c06']) {
  const dir = path.join(PUB, 'cases', cid);
  const plate = path.join(dir, 'plate.webp');
  const depth = path.join(dir, 'depth.webp');
  if (!fs.existsSync(plate) || !fs.existsSync(depth)) {
    console.error(`[art:verify] FAIL: missing plate or depth for ${cid}`);
    failures++;
    continue;
  }
  const pm = await sharp(plate).metadata();
  if (pm.width < 2000 || pm.height < 1100) {
    console.error(`[art:verify] FAIL: low-res plate ${cid}: ${pm.width}x${pm.height}`);
    failures++;
  }
  let caseBytes = 0;
  for (const f of fs.readdirSync(dir)) {
    const st = fs.statSync(path.join(dir, f));
    caseBytes += st.size;
  }
  totalBytes += caseBytes;
  if (caseBytes > 4.0 * 1024 * 1024) {
    console.error(`[art:verify] FAIL: ${cid} exceeds 4.0 MB budget: ${(caseBytes / 1024 / 1024).toFixed(2)} MB`);
    failures++;
  }
  for (let i = 0; i < 12; i++) {
    if (!fs.existsSync(path.join(dir, `item_${i}.webp`))) {
      console.error(`[art:verify] FAIL: missing ${cid}/item_${i}.webp`);
      failures++;
    }
  }
  for (let i = 0; i < 8; i++) {
    if (!fs.existsSync(path.join(dir, `actor_${i}.webp`))) {
      console.error(`[art:verify] FAIL: missing ${cid}/actor_${i}.webp`);
      failures++;
    }
  }
  console.log(`[art:verify] ${cid}: OK (${(caseBytes / 1024 / 1024).toFixed(2)} MB, plate ${pm.width}x${pm.height})`);
}

for (const f of ['pip_eureka.webp', 'pip_shocked.webp', 'pip_sheepish.webp', 'biscuit_sniff.webp', 'biscuit_fainted.webp', 'gus.webp']) {
  const fp = path.join(PUB, 'shared', f);
  if (!fs.existsSync(fp)) {
    console.error(`[art:verify] FAIL: missing shared/${f}`);
    failures++;
  } else {
    totalBytes += fs.statSync(fp).size;
  }
}

console.log(`[art:verify] Total art size: ${(totalBytes / 1024 / 1024).toFixed(2)} MB, failures: ${failures}`);
if (failures > 0) process.exit(1);
