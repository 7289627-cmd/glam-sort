// The emulator phone as seen from outside: taps, keys, pictures and what Android shows in front.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const [, , PKG, OUT] = process.argv;
fs.mkdirSync(OUT, { recursive: true });

const WAIT = { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'], timeout: 40_000, killSignal: 'SIGKILL' };
export const adb = (...a) => execFileSync('adb', a, WAIT);
export const sh = (cmd) => adb('shell', cmd).toString();
export const trySh = (cmd) => {
  try {
    return sh(cmd);
  } catch (e) {
    return String(e.stdout ?? '');
  }
};
export const nap = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const say = (text) => process.stdout.write(`${text}\n`);

export const failed = [];
export function check(ok, what) {
  say(`${ok ? 'PASS' : 'FAIL'}  ${what}`);
  if (!ok) failed.push(what);
}
/** False when the virtual phone itself has frozen. That says nothing about the game. */
export const alive = () => trySh('echo yes').includes('yes');

/** Written while playing, so the last lines are there even if the phone freezes. */
export function keepLog() {
  adb('logcat', '-c');
  const file = path.join(OUT, 'play.log');
  const child = spawn('adb', ['logcat'], { stdio: ['ignore', fs.openSync(file, 'w'), 'ignore'] });
  return () => {
    child.kill();
    return fs.readFileSync(file, 'utf8');
  };
}
let shots = 0;
export function shot(name) {
  shots += 1;
  const file = path.join(OUT, `${String(shots).padStart(2, '0')}-${name}.png`);
  fs.writeFileSync(file, adb('exec-out', 'screencap', '-p'));
}
export function front() {
  const all = trySh('dumpsys activity activities');
  return /(?:topResumedActivity|mResumedActivity)[=:].*? ([\w.]+\/[\w.$]+)/.exec(all)?.[1] ?? '';
}
export const launch = () => sh(`monkey -p ${PKG} -c android.intent.category.LAUNCHER 1`);

const get = (node, key) => new RegExp(` ${key}="([^"]*)"`).exec(node)?.[1] ?? '';
/** Everything Android can name on the screen, also in an ad or in Google's consent form. */
export function nodes() {
  trySh('uiautomator dump /sdcard/ui.xml');
  const xml = trySh('cat /sdcard/ui.xml; rm -f /sdcard/ui.xml');
  return [...xml.matchAll(/<node [^>]*>/g)].map(([node]) => {
    const [x1, y1, x2, y2] = (get(node, 'bounds').match(/\d+/g) ?? [0, 0, 0, 0]).map(Number);
    const text = `${get(node, 'text')} ${get(node, 'content-desc')}`.trim();
    return { text, id: get(node, 'resource-id'), x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  });
}
/** How many sounds Android is playing for the game right now. */
export function sounds() {
  const uid = /userId=(\d+)/.exec(trySh(`dumpsys package ${PKG}`))?.[1];
  const players = trySh('dumpsys audio')
    .split('\n')
    .filter((l) => l.includes('AudioPlaybackConfiguration'));
  return players.filter((l) => l.includes(`u/pid:${uid}/`) && l.includes('state:started')).length;
}
