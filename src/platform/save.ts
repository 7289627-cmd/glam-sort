import type { CaseId, CaseRecord, Charges, SaveState, Stars } from '../core/types';

const KEY = 'busted_v2';
const CASE_IDS: readonly CaseId[] = ['manor', 'express', 'masquerade', 'lighthouse'];

const isObj = (x: unknown): x is Readonly<Record<string, unknown>> => typeof x === 'object' && x !== null;
const num = (v: unknown, fb: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fb);
const starsOf = (v: unknown): Stars | null => (v === 1 || v === 2 || v === 3 ? v : null);

export function defaultSave(): SaveState {
  return {
    v: 2,
    solved: {},
    charges: { loupe: 2, uv: 2, hound: 3, flash: 3 },
    daily: null,
    settings: { music: 0.7, sfx: 0.85, motion: 'full' },
  };
}

function parseSolved(raw: unknown): Readonly<Partial<Record<CaseId, CaseRecord>>> {
  if (!isObj(raw)) return {};
  const out: Partial<Record<CaseId, CaseRecord>> = {};
  for (const id of CASE_IDS) {
    const rec = raw[id];
    if (!isObj(rec)) continue;
    const stars = starsOf(rec['stars']);
    const best = num(rec['best'], -1);
    if (stars !== null && best >= 0) out[id] = { stars, best };
  }
  return out;
}

function parseCharges(raw: unknown): Charges {
  const def = defaultSave().charges;
  if (!isObj(raw)) return def;
  const pick = (v: unknown, fb: number): number => Math.max(0, Math.min(99, Math.floor(num(v, fb))));
  return {
    loupe: pick(raw['loupe'], def.loupe),
    uv: pick(raw['uv'], def.uv),
    hound: pick(raw['hound'], def.hound),
    flash: pick(raw['flash'], def.flash),
  };
}

function parseDaily(raw: unknown): SaveState['daily'] {
  if (!isObj(raw)) return null;
  const day = raw['day'];
  const streak = num(raw['streak'], -1);
  return typeof day === 'string' && day.length === 10 && streak >= 0 ? { day, streak: Math.floor(streak) } : null;
}

function parseSettings(raw: unknown): SaveState['settings'] {
  const def = defaultSave().settings;
  if (!isObj(raw)) return def;
  const clamp = (v: unknown, fb: number): number => Math.max(0, Math.min(1, num(v, fb)));
  const motion = raw['motion'] === 'reduced' ? 'reduced' : 'full';
  return { music: clamp(raw['music'], def.music), sfx: clamp(raw['sfx'], def.sfx), motion };
}

export function parseSave(raw: unknown): SaveState {
  if (!isObj(raw) || raw['v'] !== 2) return defaultSave();
  return {
    v: 2,
    solved: parseSolved(raw['solved']),
    charges: parseCharges(raw['charges']),
    daily: parseDaily(raw['daily']),
    settings: parseSettings(raw['settings']),
  };
}

export function loadSave(read: (key: string) => string | null): SaveState {
  try {
    const text = read(KEY);
    if (text === null || text === '') return defaultSave();
    const parsed: unknown = JSON.parse(text);
    return parseSave(parsed);
  } catch {
    return defaultSave();
  }
}

export function storeSave(write: (key: string, value: string) => void, save: SaveState): void {
  try {
    write(KEY, JSON.stringify(save));
  } catch {
    // storage quota or private mode
  }
}
