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
  'marimba-c5',
  'bgm',
  'vo-super',
  'vo-amazing',
] as const;
export type ClipId = (typeof CLIPS)[number];

const rawCache = new Map<ClipId, Promise<ArrayBuffer | null>>();
export function loadRaw(id: ClipId): Promise<ArrayBuffer | null> {
  const hit = rawCache.get(id);
  if (hit) return hit;
  const p = fetch(`./audio/${id}.mp3`)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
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
