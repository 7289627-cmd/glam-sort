import type { CgState } from '../core/cg-types';
import { blockedUidSet } from '../core/layouts';
import type { ItemKind, Tile, WaveSpec } from '../core/types';
import { ICON } from './icons';
import { itemName, itemSrc } from './season';
import { setImgSrc } from './shell';

type CgBoardCtx = Readonly<{
  spec: WaveSpec;
  blocked: ReadonlySet<number>;
  guide: boolean;
  guideFirstUid: number;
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

function idleHintKind(s: CgState, blocked: ReadonlySet<number>, guide: boolean): ItemKind | null {
  if (guide || s.idleSec < 4 || s.modal.kind !== 'none' || s.tab !== 'play') return null;
  const openKinds = s.tiles.filter((t) => !t.ice && !blocked.has(t.uid)).map((t) => t.kind);
  const openSet = new Set(openKinds);
  const inTray = s.tray.find((t) => openSet.has(t.kind));
  return inTray ? inTray.kind : firstDupKind(openKinds);
}

function tileAccent(t: Tile, blocked: boolean, x: CgBoardCtx): string {
  if (blocked || t.ice) return '';
  if (x.guide && t.z === 2 && t.kind === 'latte') return 'guide';
  if (x.pairs.has(t.kind)) return 'pair-glow';
  return x.idle === t.kind ? 'idle-hint' : '';
}

function createCgTileEl(t: Tile): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.dataset['act'] = 'pick';
  el.dataset['tile'] = String(t.uid);
  el.dataset['sig'] = '';
  el.innerHTML = `<span class="cg-tile-face"><span class="cg-tile-sheen"></span><span class="cg-tap-hand" hidden>${ICON.hand}</span><img class="cg-tile-img" alt="" draggable="false" /><span class="cg-mystery-veil" hidden>${ICON.question}</span><span class="cg-ice-veil" hidden>${ICON.ice}</span></span>`;
  return el;
}
function positionTile(el: HTMLButtonElement, t: Tile, idx: number, spec: WaveSpec): void {
  const key = [t.x, t.y, t.z, spec.cols, spec.rows].join();
  if (el.dataset['pos'] === key) return;
  el.dataset['pos'] = key;
  el.dataset['sig'] = '';
  el.style.left = `${(t.x / (spec.cols * 2)) * 100}%`;
  el.style.top = `${(t.y / (spec.rows * 2)) * 100}%`;
  el.style.width = `${100 / spec.cols}%`;
  el.style.height = `${100 / spec.rows}%`;
  el.style.zIndex = String(t.z * 30 + t.y * 2 + 1);
  el.style.setProperty('--x', String(t.x));
  el.style.setProperty('--y', String(t.y));
  el.style.setProperty('--z', String(t.z));
  el.style.setProperty('--d', `${((t.x + t.y + t.z) * 0.21).toFixed(2)}s`);
  el.style.setProperty('--i', String(idx));
}

function tileClass(t: Tile, blocked: boolean, accent: string, flags: readonly [boolean, boolean]): string {
  const [deal, revealed] = flags;
  const parts = ['cg-tile', `cg-z${Math.min(3, t.z)}`, blocked ? 'blocked' : 'playable'];
  if (t.mystery) parts.push('mystery');
  if (t.ice) parts.push('iced');
  if (accent !== '') parts.push(accent);
  if (deal) parts.push('deal');
  if (revealed) parts.push('reveal-flip');
  return parts.join(' ');
}

function patchTileOverlays(el: HTMLButtonElement, t: Tile, showHand: boolean): void {
  const img = el.querySelector<HTMLImageElement>('.cg-tile-img');
  if (img) {
    if (t.mystery) img.hidden = true;
    else setImgSrc(img, itemSrc(t.kind), itemName(t.kind));
  }
  const mVeil = el.querySelector<HTMLElement>('.cg-mystery-veil');
  if (mVeil) mVeil.hidden = !t.mystery;
  const iVeil = el.querySelector<HTMLElement>('.cg-ice-veil');
  if (iVeil) iVeil.hidden = !t.ice;
  const hand = el.querySelector<HTMLElement>('.cg-tap-hand');
  if (hand) hand.hidden = !showHand;
}

const tileSig = (t: Tile, blocked: boolean, accent: string, flags: readonly [boolean, boolean]): string =>
  `${t.kind}:${Number(blocked)}:${Number(t.mystery)}:${Number(t.ice)}:${accent}:${Number(flags[0])}:${Number(flags[1])}`;

const awakens = (el: HTMLElement, t: Tile, blocked: boolean): boolean =>
  el.classList.contains('blocked') && !blocked && !t.ice;
function patchTileEl(el: HTMLButtonElement, t: Tile, x: CgBoardCtx): void {
  const blocked = x.blocked.has(t.uid);
  const accent = tileAccent(t, blocked, x);
  const showHand = x.guide && t.uid === x.guideFirstUid;
  const sig = tileSig(t, blocked, accent, [x.deal, showHand]);
  if (el.dataset['sig'] === sig) return;
  const awake = awakens(el, t, blocked);
  const thawed = el.classList.contains('iced') && !t.ice;
  const prevMystery = (el.dataset['sig'] ?? '').split(':')[2] === '1';
  el.dataset['sig'] = sig;
  el.className = tileClass(t, blocked, accent, [x.deal, prevMystery && !t.mystery]);
  el.classList.toggle('awake', awake);
  el.classList.toggle('thawed', thawed);
  el.disabled = blocked || t.ice;
  el.setAttribute('aria-label', t.mystery ? 'mystery' : itemName(t.kind));
  patchTileOverlays(el, t, showHand);
}

function collectNodes(stage: HTMLElement, liveUids: ReadonlySet<number>): Map<number, HTMLButtonElement> {
  const existing = new Map<number, HTMLButtonElement>();
  for (const node of stage.querySelectorAll<HTMLButtonElement>('[data-tile]')) {
    const uid = Number(node.dataset['tile'] ?? 0);
    if (liveUids.has(uid)) existing.set(uid, node);
    else node.remove();
  }
  return existing;
}

function findGuideUid(s: CgState, blocked: ReadonlySet<number>, guide: boolean): number {
  if (!guide) return -1;
  const hit = s.tiles.find((t) => t.z === 2 && t.kind === 'latte' && !blocked.has(t.uid));
  return hit?.uid ?? -1;
}

const showGuide = (s: CgState): boolean =>
  s.mode === 'journey' && s.spec.wave === 1 && s.cleared === 0 && s.tray.length < 6 && s.modal.kind === 'none';
export function patchCgBoard(root: HTMLElement, s: CgState, pairs: ReadonlySet<ItemKind>, deal: boolean): void {
  const stage = root.querySelector<HTMLElement>('[data-cg-stage]');
  if (!stage) return;
  stage.style.setProperty('--cols', String(s.spec.cols));
  stage.style.setProperty('--rows', String(s.spec.rows));
  stage.classList.toggle('upright', s.spec.upright === true);
  const blocked = blockedUidSet(s.tiles);
  const guide = showGuide(s);
  const ctx: CgBoardCtx = {
    spec: s.spec,
    blocked,
    guide,
    guideFirstUid: findGuideUid(s, blocked, guide),
    pairs,
    idle: s.tray.length === 6 ? null : idleHintKind(s, blocked, guide),
    deal,
  };
  const existing = collectNodes(stage, new Set(s.tiles.map((t) => t.uid)));
  for (let i = 0; i < s.tiles.length; i += 1) {
    const t = s.tiles[i];
    if (!t) continue;
    const el = existing.get(t.uid) ?? stage.appendChild(createCgTileEl(t));
    positionTile(el, t, i, s.spec);
    patchTileEl(el, t, ctx);
  }
}
