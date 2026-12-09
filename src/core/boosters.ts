import { allItems, shuffleArr } from './levels';
import type { BoosterId, Cell, FxEvent, GameState, ItemKind, SlotItem, StepResult, TrayItem } from './types';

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

export function returnItemToCells(cells: readonly Cell[], t: TrayItem): readonly Cell[] {
  const slotItem: SlotItem = { uid: t.uid, kind: t.kind };
  const targetId = cells[t.fromCell] ? t.fromCell : 0;
  return cells.map((c) => (c.id === targetId ? { ...c, stack: [slotItem, ...c.stack] } : c));
}

export function applyUndo(s: GameState): StepResult | null {
  const last = s.tray[s.tray.length - 1];
  if (!last) return null;
  const cells = returnItemToCells(s.cells, last);
  return { state: { ...s, cells, tray: s.tray.slice(0, -1) }, fx: [{ kind: 'undo' }] };
}

function removeFromCells(
  cells: readonly Cell[],
  kind: ItemKind,
  need: number,
): readonly [readonly Cell[], readonly number[]] {
  let left = need;
  const fromIds: number[] = [];
  const next = cells.map((c) => {
    const kept: SlotItem[] = [];
    for (const it of c.stack) {
      if (left > 0 && it.kind === kind) {
        left -= 1;
        fromIds.push(c.id);
      } else {
        kept.push(it);
      }
    }
    return { ...c, stack: kept };
  });
  return [next, fromIds];
}

export function applyMagnet(
  s: GameState,
  resolveMatch: (ns: GameState, kind: ItemKind, slots: readonly number[], fx: FxEvent[]) => StepResult,
): StepResult | null {
  const kind = s.tray[0]?.kind ?? allItems(s.cells)[0]?.kind;
  if (kind === undefined) return null;
  const inTray = s.tray.filter((t) => t.kind === kind).length;
  const need = Math.max(0, 3 - inTray);
  const [cells, fromIds] = removeFromCells(s.cells, kind, need);
  let tray = s.tray;
  let uid = s.nextUid;
  const fx: FxEvent[] = [];
  for (const fromCell of fromIds) {
    const [nt, toSlot] = insertGrouped(tray, { uid: uid++, kind, fromCell });
    tray = nt;
    fx.push({ kind: 'fly', item: kind, fromCell, toSlot, pair: false });
  }
  const next: GameState = { ...s, cells, tray, nextUid: uid };
  const triple = findTriple(tray);
  return triple ? resolveMatch(next, triple[0], triple[1], fx) : { state: next, fx };
}

export function applyShuffle(s: GameState): StepResult {
  const tops: SlotItem[] = [];
  for (const c of s.cells) {
    const top = c.stack[0];
    if (top) tops.push(top);
  }
  const [shuffled, seed] = shuffleArr(tops, s.seed);
  const queue = [...shuffled];
  const cells = s.cells.map((c) => {
    const cur = c.stack[0];
    if (!cur) return c;
    return { ...c, stack: [queue.shift() ?? cur, ...c.stack.slice(1)] };
  });
  return { state: { ...s, cells, seed }, fx: [{ kind: 'shuffle' }] };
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
