/**
 * Optional Tier-A ElevenLabs Sound Effects API Fetcher
 * Requires ELEVENLABS_API_KEY in .env.local (Starter+ commercial plan).
 * Usage: npm run audio:eleven -- --slots clue.found,stg.busted,gag.honk
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { FFMPEG } from '../lib/ffmpeg.mjs';

const PROMPTS = {
  'clue.found': 'cartoon cork pop followed by bright cheerful vibraphone chime, crisp game sfx, short',
  'board.pin': 'sharp pushpin sticking into a corkboard, close mic tactile foley',
  'decoy.quip': 'comedic cartoon slide whistle downward and wet fish flop, playful',
  'uv.on': 'fluorescent blacklight tube switch clunk and electric tink hum startup',
  'biscuit.fetch': 'small cartoon hound dog three excited barks and comedic soft thud',
  'stg.busted': 'heavy wooden rubber stamp thunk slamming onto desk with brass jazz fanfare hit',
  'gag.honk': 'comedic cartoon goose honk, bright funny foley',
  'gag.burp': 'short cute comedic cartoon dog burp, lighthearted',
  'gag.scratch': 'classic DJ vinyl record scratch stop, crisp',
};

const envFile = path.join(process.cwd(), '.env.local');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
  }
}

const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey) {
  console.log('Set ELEVENLABS_API_KEY in .env.local (Starter+ commercial plan) to fetch Tier-A SFX.');
  console.log('Available prompts:', Object.keys(PROMPTS).join(', '));
  process.exit(0);
}

const args = process.argv.slice(2);
const idx = args.indexOf('--slots');
const targets = (idx >= 0 ? args[idx + 1].split(',') : Object.keys(PROMPTS)).filter((s) => PROMPTS[s]);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'busted-eleven-'));
const sfxDir = path.join(process.cwd(), 'public', 'audio', 'sfx');

for (const slot of targets) {
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
    method: 'POST',
    headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: PROMPTS[slot], duration_seconds: 1.4, prompt_influence: 0.45 }),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${slot} failed: ${res.status}`);
  const rawPath = path.join(tmp, `${slot}.mp3`);
  fs.writeFileSync(rawPath, Buffer.from(await res.arrayBuffer()));
  const outPath = path.join(sfxDir, `${slot.replace(/\./g, '_')}.mp3`);
  execFileSync(FFMPEG, [
    '-y', '-loglevel', 'error', '-i', rawPath,
    '-af', 'highpass=f=45,alimiter=limit=0.88',
    '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '96k',
    '-write_xing', '0', '-id3v2_version', '0', outPath,
  ]);
  console.log('[audio:eleven] Mastered', slot);
}
fs.rmSync(tmp, { recursive: true, force: true });
