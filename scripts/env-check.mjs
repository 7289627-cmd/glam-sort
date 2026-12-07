import { execFileSync } from 'node:child_process';
import { FFMPEG, FFPROBE } from './lib/ffmpeg.mjs';

const ffVer = execFileSync(FFMPEG, ['-version'], { encoding: 'utf8' }).split(/\r?\n/)[0];
const fpVer = execFileSync(FFPROBE, ['-version'], { encoding: 'utf8' }).split(/\r?\n/)[0];
const { default: sharp } = await import('sharp');

const lines = [
  `[env-check] Node: ${process.version}`,
  `[env-check] ffmpeg: ${FFMPEG} -> ${ffVer}`,
  `[env-check] ffprobe: ${FFPROBE} -> ${fpVer}`,
  `[env-check] sharp: ${sharp.versions.sharp} libvips: ${sharp.versions.vips}`,
  '[env-check] OK',
];
process.stdout.write(`${lines.join('\n')}\n`);
