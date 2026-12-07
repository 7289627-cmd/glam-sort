import type { CaseId, CaseRecord, SaveState } from '../core/types';

const KEY = 'busted_v2';
const IDS: readonly CaseId[] = ['manor', 'express', 'masquerade', 'lighthouse'];
const isObj = (x: unknown): x is Readonly<Record<string, unknown>> => typeof x === 'object' && x !== null;
const num = (v: unknown, fb: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fb);
const ci = (v: unknown, fb: number): number => Math.max(0, Math.min(99, Math.floor(num(v, fb))));
export const defaultSave = (): SaveState => ({
  v: 2,
  solved: {},
  charges: { loupe: 2, uv: 2, hound: 3, flash: 3 },
  daily: null,
  settings: { music: 0.7, sfx: 0.85, motion: 'full' },
});
function parseSolved(raw: unknown): Readonly<Partial<Record<CaseId, CaseRecord>>> {
  if (!isObj(raw)) return {};
  const out: Partial<Record<CaseId, CaseRecord>> = {};
  for (const id of IDS) {
    const rec = raw[id];
    if (!isObj(rec)) continue;
    const [s, best] = [rec['stars'], num(rec['best'], -1)];
    if ((s === 1 || s === 2 || s === 3) && best >= 0) out[id] = { stars: s, best };
  }
  return out;
}
function parseDaily(d: unknown): SaveState['daily'] {
  if (!isObj(d) || typeof d['day'] !== 'string' || d['day'].length !== 10) return null;
  const st = num(d['streak'], -1);
  return st >= 0 ? { day: d['day'], streak: Math.floor(st) } : null;
}
export function parseSave(raw: unknown): SaveState {
  if (!isObj(raw) || raw['v'] !== 2) return defaultSave();
  const [c, st] = [isObj(raw['charges']) ? raw['charges'] : {}, isObj(raw['settings']) ? raw['settings'] : {}];
  const cl = (v: unknown, fb: number): number => Math.max(0, Math.min(1, num(v, fb)));
  return {
    v: 2,
    solved: parseSolved(raw['solved']),
    charges: { loupe: ci(c['loupe'], 2), uv: ci(c['uv'], 2), hound: ci(c['hound'], 3), flash: ci(c['flash'], 3) },
    daily: parseDaily(raw['daily']),
    settings: {
      music: cl(st['music'], 0.7),
      sfx: cl(st['sfx'], 0.85),
      motion: st['motion'] === 'reduced' ? 'reduced' : 'full',
    },
  };
}
export function loadSave(read: (k: string) => string | null): SaveState {
  try {
    const t = read(KEY);
    return t !== null && t !== '' ? parseSave(JSON.parse(t)) : defaultSave();
  } catch {
    return defaultSave();
  }
}
export function storeSave(write: (k: string, v: string) => void, save: SaveState): void {
  try {
    write(KEY, JSON.stringify(save));
  } catch {
    // ignore storage limits
  }
}
