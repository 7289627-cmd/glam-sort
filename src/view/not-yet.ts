import type { CgState } from '../core/cg-types';
import type { Tile } from '../core/types';
import { playNo } from './sound';

const SAY_MS = 2600;
const NUDGE_MS = 520;
let sayTimer = 0;

const tileEl = (root: HTMLElement, uid: number): HTMLElement | null =>
  root.querySelector<HTMLElement>(`[data-tile="${uid}"]`);

function nudge(el: HTMLElement | null, cls: 'nudge' | 'shiver'): void {
  if (!el) return;
  el.classList.remove(cls);
  el.getBoundingClientRect();
  el.classList.add(cls);
  window.setTimeout(() => el.classList.remove(cls), NUDGE_MS);
}

export function hush(root: HTMLElement): void {
  window.clearTimeout(sayTimer);
  root.querySelector('.cg-say')?.remove();
}

/** One short line next to these tiles, above the finger where there is room. The first is the one that was tapped. */
function sayAt(root: HTMLElement, tiles: readonly HTMLElement[], text: string): void {
  const table = root.querySelector<HTMLElement>('.cg-tabletop');
  if (!table) return;
  const el = document.createElement('div');
  el.className = 'cg-say';
  el.setAttribute('role', 'status');
  el.textContent = text;
  table.append(el);
  const box = table.getBoundingClientRect();
  const all = tiles.map((tile) => tile.getBoundingClientRect());
  const middle = (all[0]?.left ?? 0) + (all[0]?.width ?? 0) / 2;
  const half = el.offsetWidth / 2 + 6;
  const x = Math.min(box.width - half, Math.max(half, middle - box.left));
  const above = Math.min(...all.map((r) => r.top)) - box.top - el.offsetHeight - 10;
  const below = Math.max(...all.map((r) => r.bottom)) - box.top + 12;
  el.style.left = `${x}px`;
  const lowest = box.height - el.offsetHeight - 6;
  el.style.top = `${above >= 4 ? above : Math.min(below, lowest)}px`;
  sayTimer = window.setTimeout(() => hush(root), SAY_MS);
}

const lies = (t: Tile, under: Tile): boolean =>
  t.z > under.z && Math.abs(t.x - under.x) < 2 && Math.abs(t.y - under.y) < 2;
/** Everything that has to go before this tile is free, up to the ones that can be taken now. */
function pileOn(tile: Tile, all: readonly Tile[]): readonly Tile[] {
  const pile: Tile[] = [];
  for (const t of [...all].sort((a, b) => a.z - b.z)) if ([tile, ...pile].some((under) => lies(t, under))) pile.push(t);
  return pile;
}

/** A tap on a tile that cannot be taken yet: the tiles in the way move, and ice says what melts it. */
export function showWhyNot(root: HTMLElement, s: CgState, uid: number): void {
  const tile = s.tiles.find((t) => t.uid === uid);
  const el = tileEl(root, uid);
  if (!tile || !el) return;
  playNo();
  hush(root);
  const pile = pileOn(tile, s.tiles).flatMap((top) => tileEl(root, top.uid) ?? []);
  for (const top of pile) nudge(top, 'nudge');
  if (!tile.ice) {
    sayAt(root, [el, ...pile], 'Take the tiles on top first');
    return;
  }
  nudge(el, 'shiver');
  sayAt(root, [el], 'Make any match to melt ice');
}
