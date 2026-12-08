import { allItems, shuffleArr } from './levels';
import type { BoosterId, Cubby, FxEvent, GameState, ItemKind, Row3, SlotItem, StepResult, TrayItem } from './types';

export function setSlot(row: Row3, slot: 0 | 1 | 2, val: SlotItem | null): Row3 {
  if (slot === 0) return [val, row[1], row[2]];
  return slot === 1 ? [row[0], val, row[2]] : [row[0], row[1], val];
}

export function insertGrouped(tray: readonly TrayItem[], item: TrayItem): readonly [readonly TrayItem[], number] {
  let idx = -1;
  for (let i = tray.length - 1; i >= 0; i -= 1) {
    if (tray[i]?.kind === item.kind) {
      idx = i + 1;
      break;
    }
  }
  const at = idx === -1 ? tray.length : idx;
  return [[...tray.slice(0, at), item, ...tray.slice(at)], at];
}

export function findTriple(tray: readonly TrayItem[]): readonly [ItemKind, readonly number[]] | null {
  for (let i = 0; i <= tray.length - 3; i += 1) {
    const a = tray[i];
    if (a && tray[i + 1]?.kind === a.kind && tray[i + 2]?.kind === a.kind) {
      return [a.kind, [i, i + 1, i + 2]];
    }
  }
  return null;
}

function putInCubby(c: Cubby, item: SlotItem, pref: 0 | 1 | 2): Cubby | null {
  const f = c.layers[0];
  if (!f) return null;
  const order: readonly (0 | 1 | 2)[] = [pref, 0, 1, 2];
  for (const s of order) {
    if (f[s] === null) return { ...c, layers: [setSlot(f, s, item), ...c.layers.slice(1)] };
  }
  return null;
}

export function returnItemToCubbies(cubbies: readonly Cubby[], t: TrayItem): readonly Cubby[] {
  const slotItem: SlotItem = { uid: t.uid, kind: t.kind };
  const pref = cubbies[t.fromCubby];
  const direct = pref ? putInCubby(pref, slotItem, t.fromSlot) : null;
  if (direct) return cubbies.map((c) => (c.id === direct.id ? direct : c));
  for (const c of cubbies) {
    const placed = putInCubby(c, slotItem, 0);
    if (placed) return cubbies.map((x) => (x.id === placed.id ? placed : x));
  }
  const first = cubbies[0];
  if (!first) return cubbies;
  const pushed: Cubby = { ...first, layers: [[slotItem, null, null], ...first.layers] };
  return [pushed, ...cubbies.slice(1)];
}

export function applyUndo(s: GameState): StepResult | null {
  const last = s.tray[s.tray.length - 1];
  if (!last) return null;
  const cubbies = returnItemToCubbies(s.cubbies, last);
  return { state: { ...s, cubbies, tray: s.tray.slice(0, -1) }, fx: [{ kind: 'undo' }] };
}

const EMPTY_ROW: Row3 = [null, null, null];

function removeFromCubbies(
  cubbies: readonly Cubby[],
  kind: ItemKind,
  need: number,
): readonly [readonly Cubby[], number] {
  let left = need;
  const next = cubbies.map((c) => {
    const layers = c.layers
      .map((row): Row3 => {
        const take = (it: SlotItem | null): SlotItem | null => {
          if (left > 0 && it?.kind === kind) {
            left -= 1;
            return null;
          }
          return it;
        };
        return [take(row[0]), take(row[1]), take(row[2])];
      })
      .filter((r) => r.some((x) => x !== null));
    return { ...c, layers: layers.length > 0 ? layers : [EMPTY_ROW] };
  });
  return [next, need - left];
}

export function applyMagnet(
  s: GameState,
  resolveMatch: (ns: GameState, kind: ItemKind, slots: readonly number[], fx: FxEvent[]) => StepResult,
): StepResult | null {
  const kind = s.tray[0]?.kind ?? allItems(s.cubbies)[0]?.kind;
  if (kind === undefined) return null;
  const inTray = s.tray.filter((t) => t.kind === kind).length;
  const need = Math.max(0, 3 - inTray);
  const [cubbies, taken] = removeFromCubbies(s.cubbies, kind, need);
  let tray = s.tray;
  let uid = s.nextUid;
  const fx: FxEvent[] = [];
  for (let i = 0; i < taken; i += 1) {
    const [nt, toSlot] = insertGrouped(tray, { uid: uid++, kind, fromCubby: 0, fromSlot: 1 });
    tray = nt;
    fx.push({ kind: 'fly', item: kind, fromCubby: 0, fromSlot: 1, toSlot, pair: false });
  }
  const next: GameState = { ...s, cubbies, tray, nextUid: uid };
  const triple = findTriple(tray);
  return triple ? resolveMatch(next, triple[0], triple[1], fx) : { state: next, fx };
}

function remapFront(c: Cubby, mixed: SlotItem[]): Cubby {
  const f = c.layers[0];
  if (!f) return c;
  const pick = (cur: SlotItem | null): SlotItem | null => (cur ? (mixed.shift() ?? cur) : null);
  return { ...c, layers: [[pick(f[0]), pick(f[1]), pick(f[2])], ...c.layers.slice(1)] };
}

export function applyShuffle(s: GameState): StepResult {
  const bag: SlotItem[] = [];
  for (const c of s.cubbies) {
    if (!c.layers[0]) continue;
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
  return applyShuffle(s);
}
