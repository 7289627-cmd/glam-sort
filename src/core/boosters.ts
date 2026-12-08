import { shuffleArr } from './levels';
import type { BoosterId, Cubby, FxEvent, GameState, ItemKind, Row3, SlotItem, StepResult, TrayItem } from './types';

export function setSlot(row: Row3, slot: 0 | 1 | 2, val: SlotItem | null): Row3 {
  if (slot === 0) return [val, row[1], row[2]];
  return slot === 1 ? [row[0], val, row[2]] : [row[0], row[1], val];
}

export function insertGrouped(tray: readonly TrayItem[], item: TrayItem): readonly [readonly TrayItem[], number] {
  let last = -1;
  for (let i = 0; i < tray.length; i += 1) if (tray[i]?.kind === item.kind) last = i;
  const at = last >= 0 ? last + 1 : tray.length;
  return [[...tray.slice(0, at), item, ...tray.slice(at)], at];
}

export function findTriple(tray: readonly TrayItem[]): readonly [ItemKind, readonly number[]] | null {
  for (let i = 0; i <= tray.length - 3; i += 1) {
    const [a, b, c] = [tray[i], tray[i + 1], tray[i + 2]];
    if (a && b && c && a.kind === b.kind && b.kind === c.kind) return [a.kind, [i, i + 1, i + 2]];
  }
  return null;
}

export function applyUndo(s: GameState): StepResult | null {
  const last = s.tray[s.tray.length - 1];
  const target = last ? s.cubbies[last.fromCubby] : undefined;
  if (!last || !target) return null;
  const front = target.layers[0];
  const put: SlotItem = { uid: last.uid, kind: last.kind };
  const layers: readonly Row3[] =
    front?.[last.fromSlot] === null
      ? [setSlot(front, last.fromSlot, put), ...target.layers.slice(1)]
      : [setSlot([null, null, null], last.fromSlot, put), ...target.layers];
  const cubbies = s.cubbies.map((c) => (c.id === target.id ? { ...c, layers } : c));
  return { state: { ...s, cubbies, tray: s.tray.slice(0, -1) }, fx: [{ kind: 'undo' }] };
}

function mostCommonInTray(tray: readonly TrayItem[]): ItemKind | null {
  const counts = new Map<ItemKind, number>();
  for (const t of tray) counts.set(t.kind, (counts.get(t.kind) ?? 0) + 1);
  let [best, bestN]: [ItemKind | null, number] = [null, 0];
  for (const [k, n] of counts) if (n > bestN) [best, bestN] = [k, n];
  return best;
}

function chooseMagnetKind(s: GameState): ItemKind | null {
  const fromTray = mostCommonInTray(s.tray);
  if (fromTray !== null) return fromTray;
  const open = s.cubbies.find((c) => c.lock === 0 && c.layers[0]?.some((x) => x !== null) === true);
  return open?.layers[0]?.find((x) => x !== null)?.kind ?? null;
}

function stripFromRow(
  row: Row3,
  kind: ItemKind,
  need: number,
  onTake: (it: SlotItem, slot: 0 | 1 | 2) => void,
): readonly [Row3, number] {
  let [r, left] = [row, need];
  for (const slot of [0, 1, 2] as const) {
    const it = r[slot];
    if (left > 0 && it?.kind === kind) {
      r = setSlot(r, slot, null);
      onTake(it, slot);
      left -= 1;
    }
  }
  return [r, left];
}

export function applyMagnet(
  s: GameState,
  resolveMatch: (ns: GameState, kind: ItemKind, slots: readonly number[], fx: FxEvent[]) => StepResult,
): StepResult | null {
  const kind = chooseMagnetKind(s);
  if (kind === null) return null;
  let need = Math.max(0, 3 - s.tray.filter((t) => t.kind === kind).length);
  let tray = s.tray;
  const fx: FxEvent[] = [];
  const cubbies = s.cubbies.map((c) => {
    if (need <= 0) return c;
    const layers = c.layers.map((row, li) => {
      const [nr, left] = stripFromRow(row, kind, need, (it, slot) => {
        const [nt, toSlot] = insertGrouped(tray, { uid: it.uid, kind, fromCubby: c.id, fromSlot: slot });
        tray = nt;
        if (li === 0) fx.push({ kind: 'fly', item: kind, fromCubby: c.id, fromSlot: slot, toSlot });
      });
      need = left;
      return nr;
    });
    return { ...c, layers: layers.filter((r) => r.some((x) => x !== null)) };
  });
  const next: GameState = { ...s, cubbies, tray };
  const triple = findTriple(tray);
  return triple ? resolveMatch(next, triple[0], triple[1], fx) : { state: next, fx };
}

function remapFront(c: Cubby, mixed: SlotItem[]): Cubby {
  const f = c.layers[0];
  if (c.lock > 0 || !f) return c;
  const pick = (cur: SlotItem | null): SlotItem | null => (cur ? (mixed.shift() ?? cur) : null);
  const nr: Row3 = [pick(f[0]), pick(f[1]), pick(f[2])];
  return { ...c, layers: [nr, ...c.layers.slice(1)] };
}

export function applyShuffle(s: GameState): StepResult {
  const bag: SlotItem[] = [];
  for (const c of s.cubbies) {
    if (c.lock > 0 || !c.layers[0]) continue;
    for (const x of c.layers[0]) if (x) bag.push(x);
  }
  const [shuffled, seed] = shuffleArr(bag, s.seed);
  const queue = [...shuffled];
  return { state: { ...s, cubbies: s.cubbies.map((c) => remapFront(c, queue)), seed }, fx: [{ kind: 'shuffle' }] };
}

export function runBooster(
  s: GameState,
  id: BoosterId,
  resolveMatch: (ns: GameState, kind: ItemKind, slots: readonly number[], fx: FxEvent[]) => StepResult,
): StepResult | null {
  if (id === 'undo') return applyUndo(s);
  if (id === 'magnet') return applyMagnet(s, resolveMatch);
  if (id === 'shuffle') return applyShuffle(s);
  return { state: { ...s, freezeLeft: 20 }, fx: [{ kind: 'freeze' }] };
}

export function returnItemToCubbies(cubbies: readonly Cubby[], t: TrayItem): readonly Cubby[] {
  const idx = cubbies.findIndex((c) => c.lock === 0 && (c.layers[0]?.some((x) => x === null) ?? true));
  const ci = idx >= 0 ? idx : 0;
  return cubbies.map((c, i) => {
    if (i !== ci) return c;
    const put: SlotItem = { uid: t.uid, kind: t.kind };
    const f = c.layers[0];
    const empty = f ? ([0, 1, 2] as const).find((k) => f[k] === null) : undefined;
    const layers =
      f && empty !== undefined
        ? [setSlot(f, empty, put), ...c.layers.slice(1)]
        : [setSlot([null, null, null], 0, put), ...c.layers];
    return { ...c, layers };
  });
}
