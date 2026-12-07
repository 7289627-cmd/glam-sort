import fs from 'node:fs';
import path from 'node:path';
import { runFfprobeJson } from '../lib/ffmpeg.mjs';

const ROOT = process.cwd();
const manifestPath = path.join(ROOT, 'src', 'audio', 'manifest.generated.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

let fail = 0;
let checked = 0;
let totalBytes = 0;

if (/non-?commercial|\bnc\b/i.test(manifest.license || '')) {
  console.error('[audio:qa] FAIL: Non-commercial license detected:', manifest.license);
  fail++;
}

const files = [
  ...Object.values(manifest.sfx || {}),
  ...Object.values(manifest.music?.stems || {}),
  ...Object.values(manifest.amb || {}),
];

for (const rel of files) {
  const full = path.join(ROOT, 'public', rel);
  if (!fs.existsSync(full)) {
    console.error('[audio:qa] FAIL: Missing audio file:', rel);
    fail++;
    continue;
  }
  const st = fs.statSync(full);
  totalBytes += st.size;
  if (st.size < 400) {
    console.error('[audio:qa] FAIL: Suspiciously tiny file:', rel, st.size);
    fail++;
  }
  const info = runFfprobeJson(full);
  const stream = (info.streams || []).find((s) => s.codec_type === 'audio');
  if (!stream) {
    console.error('[audio:qa] FAIL: No audio stream in:', rel);
    fail++;
    continue;
  }
  const dur = Number(info.format?.duration || stream.duration || 0);
  if (!(dur > 0.03)) {
    console.error('[audio:qa] FAIL: Zero/invalid duration in:', rel, dur);
    fail++;
  }
  checked++;
}

// Verify all music stems have identical duration within 50ms
const stemDurs = Object.values(manifest.music?.stems || {}).map((rel) => {
  const info = runFfprobeJson(path.join(ROOT, 'public', rel));
  return Number(info.format?.duration || 0);
});
if (stemDurs.length > 1) {
  const span = Math.max(...stemDurs) - Math.min(...stemDurs);
  if (span > 0.05) {
    console.error('[audio:qa] FAIL: Music stem duration mismatch:', span.toFixed(4), 's');
    fail++;
  }
}

console.log(`[audio:qa] Checked ${checked} files, total ${(totalBytes / 1024 / 1024).toFixed(2)} MB, failures: ${fail}`);
if (fail > 0) process.exit(1);
