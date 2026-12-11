import { isTileBlocked, isTilePlayable } from './layouts';
import type { Tile, TrayItem, FxEvent, ItemKind } from './types';
export const TRAY_MAX = 7;
export function insertGrouped(
  tray: readonly TrayItem[],
  item: Omit<TrayItem, 'pickSeq'>,
): readonly [readonly TrayItem[], number] {
  let idx = -1;
  for (let i = tray.length - 1; i >= 0; i -= 1) {
    if (tray[i]?.kind === item.kind) {
      idx = i + 1;
      break;
    }
  }
  const at = idx === -1 ? tray.length : idx;
  const pickSeq = 1 + Math.max(0, ...tray.map((t) => t.pickSeq));
  return [[...tray.slice(0, at), { ...item, pickSeq }, ...tray.slice(at)], at];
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

export function revealUnblockedMystery(tiles: readonly Tile[], fx: Pick<FxEvent[], 'push'>): readonly Tile[] {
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

export function shatterIceTiles(tiles: readonly Tile[], count: number, fx: Pick<FxEvent[], 'push'>): readonly Tile[] {
  const iced = tiles.filter((t) => t.ice);
  if (iced.length === 0) return tiles;
  const ordered = [...iced].sort((a, b) => {
    const ab = isTileBlocked(a, tiles) ? 1 : 0;
    const bb = isTileBlocked(b, tiles) ? 1 : 0;
    return ab !== bb ? ab - bb : b.z - a.z;
  });
  const victims = new Set(ordered.slice(0, count).map((t) => t.uid));
  if (victims.size > 0) fx.push({ kind: 'iceShatter', tileUids: [...victims] });
  return tiles.map((t) => (victims.has(t.uid) ? { ...t, ice: false } : t));
}

export function ensurePlayableBoard(tiles: readonly Tile[], fx: Pick<FxEvent[], 'push'>): readonly Tile[] {
  if (tiles.length === 0 || tiles.some((t) => isTilePlayable(t, tiles))) return tiles;
  const openIced = tiles.filter((t) => t.ice && !isTileBlocked(t, tiles));
  if (openIced.length === 0) return tiles;
  const ids = new Set(openIced.map((t) => t.uid));
  fx.push({ kind: 'iceShatter', tileUids: [...ids] });
  return tiles.map((t) => (ids.has(t.uid) ? { ...t, ice: false } : t));
}
