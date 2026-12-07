import type { CaseId } from './types';

export type RemixMod = 'blackout' | 'rush';
export type DailyPlan = Readonly<{ caseId: CaseId; seed: number; remix: RemixMod }>;

export function fnv1a(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function rand(seed: number): readonly [value: number, seed: number] {
  const next = (seed + 0x6d2b79f5) >>> 0;
  let t = Math.imul(next ^ (next >>> 15), 1 | next);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

export function shuffle<T>(items: readonly T[], seed: number): readonly [list: readonly T[], seed: number] {
  const out = [...items];
  let s = seed;
  for (let i = out.length - 1; i > 0; i -= 1) {
    const [r, next] = rand(s);
    s = next;
    const j = Math.floor(r * (i + 1));
    const a = out[i];
    const b = out[j];
    if (a !== undefined && b !== undefined) {
      out[i] = b;
      out[j] = a;
    }
  }
  return [out, s];
}

function dayIndex(day: string): number {
  const parts = day.split('-').map(Number);
  const y = parts[0] ?? 2026;
  const m = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  return Math.floor(y * 365.25 + m * 30.4375 + d);
}

export function dailyPlan(day: string, solved: readonly CaseId[]): DailyPlan {
  const pool: readonly CaseId[] = solved.length > 0 ? solved : ['manor'];
  const idx = dayIndex(day);
  const caseId = pool[idx % pool.length] ?? 'manor';
  const remix: RemixMod = idx % 2 === 0 ? 'blackout' : 'rush';
  return { caseId, seed: fnv1a(`daily:${day}:${caseId}`), remix };
}
