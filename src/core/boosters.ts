import { isTileBlocked } from './layouts';
import { shuffleWithSeed } from './levels';
import type { BoosterId, FxEvent, GameState, ItemKind, StepResult, Tile, TrayItem } from './types';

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

export function cmpTile(a: Tile, b: Tile): number {
  if (a.z !== b.z) return a.z - b.z;
  if (a.y !== b.y) return a.y - b.y;
  if (a.x !== b.x) return a.x - b.x;
  return a.uid - b.uid;
}

export function sortTiles(tiles: readonly Tile[]): readonly Tile[] {
  return [...tiles].sort(cmpTile);
}

export function returnItemToBoard(tiles: readonly Tile[], t: TrayItem): readonly Tile[] {
  const restored: Tile = {
    uid: t.uid,
    kind: t.kind,
    x: t.originX,
    y: t.originY,
    z: t.originZ,
    mystery: false,
    ice: false,
  };
  return sortTiles([...tiles, restored]);
}

export function revealUnblockedMystery(tiles: readonly Tile[], fx: FxEvent[]): readonly Tile[] {
  const revealed: number[] = [];
  const next = tiles.map((t) => {
    if (t.mystery && !isTileBlocked(t, tiles)) {
      revealed.push(t.uid);
      return { ...t, mystery: false };
    }
    return t;
  });
  if (revealed.length > 0) fx.push({ kind: 'mysteryReveal', tileUids: revealed });
  return next;
}

export function applyUndo(s: GameState): StepResult | null {
  const last = s.tray[s.tray.length - 1];
  if (!last) return null;
  const tiles = returnItemToBoard(s.tiles, last);
  return { state: { ...s, tiles, tray: s.tray.slice(0, -1) }, fx: [{ kind: 'undo' }] };
}

function pickMagnetTargets(tiles: readonly Tile[], kind: ItemKind, need: number): readonly Tile[] {
  const matching = tiles.filter((t) => t.kind === kind);
  const ranked = [...matching].sort((a, b) => {
    const ab = isTileBlocked(a, tiles) ? 1 : 0;
    const bb = isTileBlocked(b, tiles) ? 1 : 0;
    return ab !== bb ? ab - bb : b.z - a.z;
  });
  return ranked.slice(0, need);
}

export function applyMagnet(
  s: GameState,
  resolveMatch: (ns: GameState, kind: ItemKind, slots: readonly number[], fx: FxEvent[]) => StepResult,
): StepResult | null {
  const kind = s.tray[0]?.kind ?? s.tiles[s.tiles.length - 1]?.kind;
  if (kind === undefined) return null;
  const inTray = s.tray.filter((t) => t.kind === kind).length;
  const need = Math.max(0, 3 - inTray);
  const picked = pickMagnetTargets(s.tiles, kind, need);
  const pickedSet = new Set(picked.map((t) => t.uid));
  const fx: FxEvent[] = [];
  let tray = s.tray;
  for (const t of picked) {
    const [nt, toSlot] = insertGrouped(tray, { uid: t.uid, kind: t.kind, originX: t.x, originY: t.y, originZ: t.z });
    tray = nt;
    fx.push({ kind: 'fly', item: t.kind, fromUid: t.uid, toSlot, pair: false });
  }
  const tiles = revealUnblockedMystery(
    s.tiles.filter((t) => !pickedSet.has(t.uid)),
    fx,
  );
  const next: GameState = { ...s, tiles, tray };
  const triple = findTriple(tray);
  return triple ? resolveMatch(next, triple[0], triple[1], fx) : { state: next, fx };
}

export function applyShuffle(s: GameState): StepResult {
  if (s.tiles.length <= 1) return { state: s, fx: [] };
  const [kinds, seed] = shuffleWithSeed(
    s.tiles.map((t) => t.kind),
    s.seed,
  );
  const tiles = s.tiles.map((t, i) => ({ ...t, kind: kinds[i] ?? t.kind }));
  return { state: { ...s, tiles, seed }, fx: [{ kind: 'shuffle' }] };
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
