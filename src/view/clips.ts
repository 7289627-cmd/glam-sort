import { isWinter } from './season';

export const CLIPS = [
  'tap',
  'pop',
  'sparkle',
  'shuffle',
  'undo',
  'click',
  'ice-1',
  'ice-2',
  'magnet',
  'warn',
  'win',
  'fail',
  'buy',
  'marimba-c5',
  'bgm',
  'vo-fabulous-1',
  'vo-fabulous-2',
  'vo-fabulous-3',
  'vo-oohlala-1',
  'vo-oohlala-2',
  'vo-magnifique-1',
  'vo-magnifique-2',
  'vo-glamorous-1',
  'vo-glamorous-2',
  'vo-chic-1',
  'vo-chic-2',
] as const;
export type ClipId = (typeof CLIPS)[number];

/** The music has sleigh bells in winter. */
const fileOf = (id: ClipId): string => (id === 'bgm' && isWinter() ? 'bgm-winter' : id);
/**
 * The iPhone app hands over its own sound files without a status: 0 and "not ok", with all the bytes there. Every
 * sound was thrown away because of that until December 30, 2026. So inside that app the bytes decide.
 */
async function readSound(r: Response): Promise<ArrayBuffer | null> {
  const fromApp = r.status === 0 && location.protocol === 'capacitor:';
  const ab = r.ok || fromApp ? await r.arrayBuffer() : null;
  return ab && ab.byteLength > 0 ? ab : null;
}
/**
 * Every mp3 begins with a little silence. Most phones cut it off, but an iPhone leaves it in front of a file with one
 * channel: 23 ms, and a tap feels late. So a sound starts where it can first be heard.
 */
export function leadOf(buf: AudioBuffer): number {
  const first = buf.getChannelData(0).findIndex((v) => Math.abs(v) > 0.002);
  return Math.min(Math.max(0, first) / buf.sampleRate, 0.05);
}
const rawCache = new Map<ClipId, Promise<ArrayBuffer | null>>();
export function loadRaw(id: ClipId): Promise<ArrayBuffer | null> {
  const hit = rawCache.get(id);
  if (hit) return hit;
  const p = fetch(`./audio/${fileOf(id)}.mp3`)
    .then(readSound)
    .catch(() => null)
    .then((ab) => {
      if (!ab) rawCache.delete(id);
      return ab;
    });
  rawCache.set(id, p);
  return p;
}
export function preloadAudio(): void {
  for (const id of CLIPS) void loadRaw(id);
}
