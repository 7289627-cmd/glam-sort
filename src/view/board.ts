import { blockedUidSet } from '../core/layouts';
import type { GameState, ItemKind, Tile, WaveSpec } from '../core/types';
import { ICON } from './icons';
import { setImgSrc } from './shell';

type BoardCtx = Readonly<{
  spec: WaveSpec;
  blocked: ReadonlySet<number>;
  guide: boolean;
  pairs: ReadonlySet<ItemKind>;
  idle: ItemKind | null;
  deal: boolean;
}>;

function firstDupKind(kinds: readonly ItemKind[]): ItemKind | null {
  const seen = new Set<ItemKind>();
  for (const k of kinds) {
    if (seen.has(k)) return k;
    seen.add(k);
  }
  return kinds[0] ?? null;
}

function idleHintKind(s: GameState, blocked: ReadonlySet<number>, guide: boolean): ItemKind | null {
  if (guide || s.idleSec < 4 || s.modal.kind !== 'none') return null;
  const openKinds = s.tiles.filter((t) => !t.ice && !blocked.has(t.uid)).map((t) => t.kind);
  const openSet = new Set(openKinds);
  const inTray = s.tray.find((t) => openSet.has(t.kind));
  return inTray ? inTray.kind : firstDupKind(openKinds);
}

function tileAccent(t: Tile, blocked: boolean, x: BoardCtx): string {
  if (blocked || t.ice) return '';
  if (x.guide && t.z === 2 && t.kind === 'latte') return 'guide';
  if (x.pairs.has(t.kind)) return 'pair-glow';
  return x.idle === t.kind ? 'idle-hint' : '';
}

function createTileEl(t: Tile): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.dataset['act'] = 'pick';
  el.dataset['tile'] = String(t.uid);
  el.dataset['sig'] = '';
  el.innerHTML = `<span class="tile-face"><span class="tile-sheen"></span><span class="tap-tag" hidden>TAP</span><img class="tile-img" alt="" draggable="false" /><span class="mystery-veil" hidden>${ICON.question}</span><span class="ice-veil" hidden>${ICON.ice}</span></span>`;
  return el;
}
function positionTile(el: HTMLButtonElement, t: Tile, idx: number, spec: WaveSpec): void {
  const key = [t.x, t.y, t.z, spec.cols, spec.rows].join();
  if (el.dataset['pos'] === key) return;
  el.dataset['pos'] = key;
  el.dataset['sig'] = '';
  const wPct = 100 / spec.cols;
  const hPct = 100 / spec.rows;
  el.style.left = `${(t.x / (spec.cols * 2)) * 100}%`;
  el.style.top = `${(t.y / (spec.rows * 2)) * 100}%`;
  el.style.width = `${wPct}%`;
  el.style.height = `${hPct}%`;
  el.style.zIndex = String(t.z * 20 + t.y + 1);
  el.style.setProperty('--z', String(t.z));
  el.style.setProperty('--d', `${((t.x + t.y + t.z) * 0.27).toFixed(2)}s`);
  el.style.setProperty('--i', String(idx));
}

function tileClass(t: Tile, blocked: boolean, accent: string, flags: readonly [boolean, boolean]): string {
  const [deal, revealed] = flags;
  const parts = ['tile-card', `layer-${Math.min(3, t.z)}`];
  if (blocked) parts.push('blocked');
  else parts.push('playable');
  if (t.mystery) parts.push('mystery');
  if (t.ice) parts.push('iced');
  if (accent !== '') parts.push(accent);
  if (deal) parts.push('deal');
  if (revealed) parts.push('reveal-flip');
  return parts.join(' ');
}

function patchTileOverlays(el: HTMLButtonElement, t: Tile, accent: string): void {
  const img = el.querySelector<HTMLImageElement>('.tile-img');
  if (img) {
    if (t.mystery) img.hidden = true;
    else setImgSrc(img, `./items/${t.kind}.webp`, t.kind);
  }
  const mVeil = el.querySelector<HTMLElement>('.mystery-veil');
  if (mVeil) mVeil.hidden = !t.mystery;
  const iVeil = el.querySelector<HTMLElement>('.ice-veil');
  if (iVeil) iVeil.hidden = !t.ice;
  const tag = el.querySelector<HTMLElement>('.tap-tag');
  if (tag) tag.hidden = accent !== 'guide';
}

const tileSig = (t: Tile, blocked: boolean, accent: string, deal: boolean): string =>
  `${t.kind}:${Number(blocked)}:${Number(t.mystery)}:${Number(t.ice)}:${accent}:${Number(deal)}`;

function patchTileEl(el: HTMLButtonElement, t: Tile, x: BoardCtx): void {
  const blocked = x.blocked.has(t.uid);
  const accent = tileAccent(t, blocked, x);
  const sig = tileSig(t, blocked, accent, x.deal);
  if (el.dataset['sig'] === sig) return;
  const prevMystery = (el.dataset['sig'] ?? '').split(':')[2] === '1';
  el.dataset['sig'] = sig;
  el.className = tileClass(t, blocked, accent, [x.deal, prevMystery && !t.mystery]);
  el.disabled = blocked || t.ice;
  el.setAttribute('aria-label', t.mystery ? 'mystery' : t.kind);
  patchTileOverlays(el, t, accent);
}

function syncStageHeader(stage: HTMLElement, s: GameState, guide: boolean): void {
  stage.style.setProperty('--cols', String(s.spec.cols));
  stage.style.setProperty('--rows', String(s.spec.rows));
  const cabinet = stage.closest('.cabinet');
  const cue = cabinet?.querySelector<HTMLElement>('[data-guide-cue]');
  if (cue) cue.hidden = !guide;
  const form = cabinet?.querySelector<HTMLElement>('[data-board-formation]');
  if (form) form.textContent = `${s.spec.layoutName} · ${s.tiles.length} LEFT`;
}

function collectTileNodes(stage: HTMLElement, liveUids: ReadonlySet<number>): Map<number, HTMLButtonElement> {
  const existing = new Map<number, HTMLButtonElement>();
  for (const node of stage.querySelectorAll<HTMLButtonElement>('[data-tile]')) {
    const uid = Number(node.dataset['tile'] ?? 0);
    if (liveUids.has(uid)) existing.set(uid, node);
    else node.remove();
  }
  return existing;
}

export function patchPyramidBoard(root: HTMLElement, s: GameState, pairs: ReadonlySet<ItemKind>, deal: boolean): void {
  const stage = root.querySelector<HTMLElement>('[data-pyramid-stage]');
  if (!stage) return;
  const blocked = blockedUidSet(s.tiles);
  const guide = s.spec.wave === 1 && s.cleared === 0 && s.modal.kind === 'none';
  const ctx: BoardCtx = { spec: s.spec, blocked, guide, pairs, idle: idleHintKind(s, blocked, guide), deal };
  syncStageHeader(stage, s, guide);
  const existing = collectTileNodes(stage, new Set(s.tiles.map((t) => t.uid)));
  for (let i = 0; i < s.tiles.length; i += 1) {
    const t = s.tiles[i];
    if (!t) continue;
    const el = existing.get(t.uid) ?? stage.appendChild(createTileEl(t));
    positionTile(el, t, i, s.spec);
    patchTileEl(el, t, ctx);
  }
}
