import type { Cell, GameState, Item, ItemKind } from '../core/types';
import { renderOverlayModal } from './modals';
import { patchBoosters, patchHudAndBar, patchMuteBtn, patchTray, setImgSrc, shellSkeleton, titleMarkup } from './shell';

function pairKindsOf(s: GameState): ReadonlySet<ItemKind> {
  const counts = new Map<ItemKind, number>();
  for (const t of s.tray) counts.set(t.kind, (counts.get(t.kind) ?? 0) + 1);
  const out = new Set<ItemKind>();
  for (const [k, n] of counts) if (n === 2) out.add(k);
  return out;
}

function firstDupKind(kinds: readonly ItemKind[]): ItemKind | null {
  const seen = new Set<ItemKind>();
  for (const k of kinds) {
    if (seen.has(k)) return k;
    seen.add(k);
  }
  return kinds[0] ?? null;
}

function idleHintKind(s: GameState, guide: boolean): ItemKind | null {
  if (guide || s.idleSec < 4 || s.modal.kind !== 'none') return null;
  const frontKinds = s.cells.map((c) => c.stack[0]?.kind).filter((k): k is ItemKind => k !== undefined);
  const frontSet = new Set(frontKinds);
  const inTray = s.tray.find((t) => frontSet.has(t.kind));
  return inTray ? inTray.kind : firstDupKind(frontKinds);
}

type CellCtx = Readonly<{ guide: boolean; pairs: ReadonlySet<ItemKind>; idle: ItemKind | null; deal: boolean }>;

function accentOf(c: Cell, kind: ItemKind, x: CellCtx): string {
  if (x.guide && c.id < 3 && kind === 'latte') return 'guide';
  if (x.pairs.has(kind)) return 'pair-glow';
  return x.idle === kind ? 'idle-hint' : '';
}

function patchEmptyCell(box: HTMLElement): void {
  box.className = 'cell cleared';
  const btn = box.querySelector<HTMLButtonElement>('.item-btn');
  const peek = box.querySelector<HTMLImageElement>('.peek-one');
  const depth = box.querySelector<HTMLElement>('.depth-badge');
  if (btn) btn.hidden = true;
  if (peek) peek.hidden = true;
  if (depth) depth.hidden = true;
}

function patchCellExtras(box: HTMLElement, next: Item | undefined, stackLen: number, isGuide: boolean): void {
  const tag = box.querySelector<HTMLElement>('.tap-tag');
  if (tag) tag.hidden = !isGuide;
  const peek = box.querySelector<HTMLImageElement>('.peek-one');
  if (peek) {
    if (next) setImgSrc(peek, `./items/${next.kind}.webp`, '');
    else peek.hidden = true;
  }
  const depth = box.querySelector<HTMLElement>('.depth-badge');
  if (depth) {
    depth.hidden = stackLen <= 1;
    if (stackLen > 1) depth.textContent = `+${stackLen - 1}`;
  }
}

function cellBtnClass(accent: string, deal: boolean, revealed: boolean): string {
  return `slot item-btn${accent !== '' ? ` ${accent}` : ''}${deal ? ' deal' : ''}${revealed ? ' reveal-pop' : ''}`;
}

function cellSig(c: Cell, accent: string, deal: boolean): string {
  const top = c.stack[0];
  if (!top) return 'empty';
  return `${top.uid}:${c.stack[1]?.kind ?? ''}:${c.stack.length}:${accent}:${deal ? '1' : '0'}`;
}

type FillOpts = Readonly<{ accent: string; prevUid: string; deal: boolean }>;

function patchFilledCell(box: HTMLElement, c: Cell, top: Item, o: FillOpts): void {
  box.className = 'cell';
  const btn = box.querySelector<HTMLButtonElement>('.item-btn');
  if (btn) {
    btn.hidden = false;
    btn.setAttribute('aria-label', top.kind);
    const revealed = !o.deal && o.prevUid !== '' && o.prevUid !== 'empty' && o.prevUid !== String(top.uid);
    btn.className = cellBtnClass(o.accent, o.deal, revealed);
  }
  const img = box.querySelector<HTMLImageElement>('.item-img');
  if (img) setImgSrc(img, `./items/${top.kind}.webp`, top.kind);
  patchCellExtras(box, c.stack[1], c.stack.length, o.accent === 'guide');
}

function patchCell(box: HTMLElement, c: Cell, x: CellCtx): void {
  const top = c.stack[0];
  const accent = top ? accentOf(c, top.kind, x) : '';
  const sig = cellSig(c, accent, x.deal);
  if (box.dataset['sig'] === sig) return;
  const prevUid = (box.dataset['sig'] ?? '').split(':')[0] ?? '';
  box.dataset['sig'] = sig;
  if (!top) patchEmptyCell(box);
  else patchFilledCell(box, c, top, { accent, prevUid, deal: x.deal });
}

function patchBoardCells(shell: HTMLElement, s: GameState, pairs: ReadonlySet<ItemKind>, deal: boolean): void {
  const guide = s.spec.wave === 1 && s.cleared === 0 && s.modal.kind === 'none';
  const ctx: CellCtx = { guide, pairs, idle: idleHintKind(s, guide), deal };
  for (const c of s.cells) {
    const box = shell.querySelector<HTMLElement>(`[data-cell-box="${c.id}"]`);
    if (box) patchCell(box, c, ctx);
  }
}

function syncTitle(root: HTMLElement, s: GameState): void {
  const existing = root.querySelector<HTMLElement>('[data-title-screen]');
  if (!existing) root.innerHTML = titleMarkup(s);
  else patchMuteBtn(existing, s.save.muted);
}

function ensureShell(root: HTMLElement, cols: 3 | 4): HTMLElement | null {
  const cur = root.querySelector<HTMLElement>('.shell');
  if (cur?.dataset['cols'] === String(cols)) return cur;
  root.innerHTML = shellSkeleton(cols);
  return root.querySelector<HTMLElement>('.shell');
}

function syncModal(root: HTMLElement, s: GameState, canAd: boolean): void {
  const layer = root.querySelector<HTMLElement>('[data-modal-layer]');
  if (!layer) return;
  const mSig = JSON.stringify([s.modal, s.save.theme, s.save.muted, s.save.bestScore, canAd]);
  if (layer.dataset['msig'] === mSig) return;
  layer.dataset['msig'] = mSig;
  layer.innerHTML = renderOverlayModal(s, canAd);
}

export function patchLiveHud(root: HTMLElement, s: GameState, shownScore: number): void {
  if (s.modal.kind !== 'title') patchHudAndBar(root, s, shownScore);
}

export type SyncOpts = Readonly<{ canAd: boolean; shownScore: number; deal: boolean }>;

export function syncApp(root: HTMLElement, s: GameState, opts: SyncOpts): void {
  if (s.modal.kind === 'title') {
    syncTitle(root, s);
    return;
  }
  const shell = ensureShell(root, s.spec.cols);
  if (!shell) return;
  shell.className = `shell theme-${s.save.theme}${s.combo >= 3 ? ' fever' : ''}${opts.deal ? ' intro' : ''}`;
  const pairs = pairKindsOf(s);
  patchBoardCells(shell, s, pairs, opts.deal);
  patchTray(shell, s, pairs);
  patchBoosters(shell, s, opts.canAd);
  patchHudAndBar(shell, s, opts.shownScore);
  syncModal(root, s, opts.canAd);
}
