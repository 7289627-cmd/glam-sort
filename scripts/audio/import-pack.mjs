/**
 * Tier-A External Audio Pack Importer (1-Command Hot Swap)
 * Usage: npm run audio:import -- --src "C:/path/to/pack" [--license "CC0"]
 * Automatically matches filenames to audio slot IDs, masters via ffmpeg 9.1, and updates manifest.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { FFMPEG } from '../lib/ffmpeg.mjs';

const args = process.argv.slice(2);
const srcIdx = args.indexOf('--src');
const licIdx = args.indexOf('--license');
const srcDir = srcIdx >= 0 ? args[srcIdx + 1] : null;
const license = licIdx >= 0 ? args[licIdx + 1] : 'Commercial Royalty-Free (Tier-A Import)';

if (!srcDir || !fs.existsSync(srcDir)) {
  console.log('Usage: npm run audio:import -- --src "<folder-of-wav-or-mp3>" [--license "CC0"]');
  console.log('Drop files named like clue_found.wav, stg_busted.wav, gag_honk.wav to replace Tier-B slots.');
  process.exit(0);
}
if (/non-?commercial|\bnc\b/i.test(license)) {
  console.error('Rejected: Non-commercial (NC) licenses are forbidden on CrazyGames.');
  process.exit(1);
}

const ROOT = process.cwd();
const sfxDir = path.join(ROOT, 'public', 'audio', 'sfx');
const manifestPath = path.join(ROOT, 'src', 'audio', 'manifest.generated.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

let replaced = 0;
for (const file of fs.readdirSync(srcDir)) {
  if (!/\.(wav|mp3|ogg|flac|m4a)$/i.test(file)) continue;
  const stem = file.replace(/\.[^.]+$/, '').toLowerCase();
  const slotKey = Object.keys(manifest.sfx).find(
    (k) => k.replace(/\./g, '_') === stem || k === stem
  );
  if (!slotKey) continue;
  const outName = `${slotKey.replace(/\./g, '_')}.mp3`;
  const outPath = path.join(sfxDir, outName);
  execFileSync(FFMPEG, [
    '-y', '-loglevel', 'error',
    '-i', path.join(srcDir, file),
    '-af', 'highpass=f=45,silenceremove=start_periods=1:start_threshold=-55dB,alimiter=limit=0.88',
    '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '96k',
    '-write_xing', '0', '-id3v2_version', '0',
    outPath,
  ]);
  console.log(`[audio:import] Replaced ${slotKey} <- ${file}`);
  replaced++;
}

if (replaced > 0) {
  manifest.tier = 'A-hybrid';
  manifest.license = license;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
}
console.log(`[audio:import] Done. Replaced ${replaced} slot(s). Run npm run audio:qa to verify.`);
