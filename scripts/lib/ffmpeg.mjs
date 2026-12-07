import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const WINGET_FFMPEG_DIR =
  'C:\\Users\\omar0\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.1-full_build\\bin';

function findBinary(name) {
  const exe = process.platform === 'win32' ? `${name}.exe` : name;
  const envKey = `${name.toUpperCase()}_PATH`;
  if (process.env[envKey] && fs.existsSync(process.env[envKey])) {
    return process.env[envKey];
  }
  const wingetCandidate = path.join(WINGET_FFMPEG_DIR, exe);
  if (fs.existsSync(wingetCandidate)) {
    return wingetCandidate;
  }
  try {
    const cmd = process.platform === 'win32' ? 'where' : 'which';
    const out = execFileSync(cmd, [name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const first = out.split(/\r?\n/)[0]?.trim();
    if (first && fs.existsSync(first)) return first;
  } catch {
    // fall through
  }
  // Scan WinGet Packages folder for any Gyan.FFmpeg version
  const wingetBase = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages');
  if (fs.existsSync(wingetBase)) {
    for (const entry of fs.readdirSync(wingetBase)) {
      if (!entry.toLowerCase().includes('ffmpeg')) continue;
      const pkgDir = path.join(wingetBase, entry);
      for (const sub of fs.readdirSync(pkgDir)) {
        const cand = path.join(pkgDir, sub, 'bin', exe);
        if (fs.existsSync(cand)) return cand;
      }
    }
  }
  throw new Error(`Could not locate ${exe}. Set ${envKey} or install ffmpeg.`);
}

export const FFMPEG = findBinary('ffmpeg');
export const FFPROBE = findBinary('ffprobe');

export function runFfmpeg(args, opts = {}) {
  return execFileSync(FFMPEG, args, { stdio: 'pipe', ...opts });
}

export function runFfprobeJson(filePath) {
  const out = execFileSync(
    FFPROBE,
    ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
    { encoding: 'utf8' }
  );
  return JSON.parse(out);
}
