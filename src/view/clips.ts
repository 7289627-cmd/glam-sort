import { VOICES } from './voice-lines';
import type { VoiceClip } from './voice-lines';

const SOUNDS = [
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
  'marimba-c5',
  'bgm',
] as const;
export type ClipId = (typeof SOUNDS)[number] | VoiceClip;
/** The voices come last: the game can start without them. */
export const CLIPS: readonly ClipId[] = [...SOUNDS, ...VOICES];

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
  const p = fetch(`./audio/${id}.mp3`)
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
