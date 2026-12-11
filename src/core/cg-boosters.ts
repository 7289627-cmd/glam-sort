import { findTriple, insertGrouped, returnItemToBoard, revealUnblockedMystery } from './boosters';
import type { CgFxEvent, CgState, CgStepResult } from './cg-types';
import { isTileBlocked, isTilePlayable } from './layouts';
import { shuffleWithSeed } from './levels';
import type { BoosterId, FxEvent, ItemKind, Tile } from './types';

export type CgMatchResolver = (s: CgState, kind: ItemKind, slots: readonly number[], fx: CgFxEvent[]) => CgStepResult;

function applyUndo(s: CgState): CgStepResult | null {
  const last = s.tray[s.tray.length - 1];
  if (!last) return null;
  const tiles = returnItemToBoard(s.tiles, last);
  return { state: { ...s, tiles, tray: s.tray.slice(0, -1) }, fx: [{ kind: 'undo' }] };
}

function mostFrequentInTray(tray: CgState['tray']): ItemKind | null {
  const counts = new Map<ItemKind, number>();
  for (const item of tray) counts.set(item.kind, (counts.get(item.kind) ?? 0) + 1);
  let best: ItemKind | null = null;
  let bestN = 0;
  for (const [k, n] of counts) {
    if (n > bestN) [best, bestN] = [k, n];
  }
  return best;
}

function chooseMagnetKind(s: CgState): ItemKind | null {
  const trayBest = mostFrequentInTray(s.tray);
  if (trayBest !== null) return trayBest;
  const open = s.tiles.find((t) => isTilePlayable(t, s.tiles));
  return open?.kind ?? s.tiles[0]?.kind ?? null;
}

export function revealCgMystery(tiles: readonly Tile[], fx: CgFxEvent[]): readonly Tile[] {
  const revFx: FxEvent[] = [];
  const out = revealUnblockedMystery(tiles, revFx);
  for (const ev of revFx) fx.push(ev);
  return out;
}

function applyMagnet(s: CgState, resolveMatch: CgMatchResolver): CgStepResult | null {
  const target = chooseMagnetKind(s);
  if (target === null) return null;
  const need = Math.max(0, 3 - s.tray.filter((t) => t.kind === target).length);
  const pulled = [...s.tiles]
    .filter((t) => t.kind === target)
    .sort((a, b) => b.z - a.z)
    .slice(0, need);
  if (pulled.length === 0) return null;
  const pulledIds = new Set(pulled.map((t) => t.uid));
  const fx: CgFxEvent[] = [];
  let tray = s.tray;
  for (const t of pulled) {
    const [nt, toSlot] = insertGrouped(tray, { uid: t.uid, kind: t.kind, originX: t.x, originY: t.y, originZ: t.z });
    tray = nt;
    fx.push({ kind: 'fly', item: t.kind, fromUid: t.uid, toSlot, pair: false });
  }
  const remaining = revealCgMystery(
    s.tiles.filter((t) => !pulledIds.has(t.uid)),
    fx,
  );
  const next: CgState = { ...s, tiles: remaining, tray };
  const triple = findTriple(tray);
  return triple ? resolveMatch(next, triple[0], triple[1], fx) : { state: next, fx };
}

function applyShuffle(s: CgState): CgStepResult | null {
  if (s.tiles.length < 2) return null;
  const kinds = s.tiles.map((t) => t.kind);
  const [shuffled, seed] = shuffleWithSeed(kinds, s.seed);
  const tiles: readonly Tile[] = s.tiles.map((t, i) => ({
    ...t,
    kind: shuffled[i] ?? t.kind,
    mystery: t.mystery && isTileBlocked(t, s.tiles),
  }));
  return { state: { ...s, tiles, seed }, fx: [{ kind: 'shuffle' }] };
}

export function runCgBooster(s: CgState, id: BoosterId, resolveMatch: CgMatchResolver): CgStepResult | null {
  if (id === 'undo') return applyUndo(s);
  if (id === 'magnet') return applyMagnet(s, resolveMatch);
  return applyShuffle(s);
}

export function shatterCgIce(tiles: readonly Tile[], count: number, fx: CgFxEvent[]): readonly Tile[] {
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

export function ensureCgPlayable(tiles: readonly Tile[], fx: CgFxEvent[]): readonly Tile[] {
  if (tiles.length === 0 || tiles.some((t) => isTilePlayable(t, tiles))) return tiles;
  const openIced = tiles.filter((t) => t.ice && !isTileBlocked(t, tiles));
  if (openIced.length === 0) return tiles;
  const ids = new Set(openIced.map((t) => t.uid));
  fx.push({ kind: 'iceShatter', tileUids: [...ids] });
  return tiles.map((t) => (ids.has(t.uid) ? { ...t, ice: false } : t));
}
