import type { GameState, ItemKind } from '../core/types';
import { patchPyramidBoard } from './board';
import { renderOverlayModal } from './modals';
import { patchSidePanels, patchSidePanelsLive } from './panels';
import { patchBoosters, patchHudAndBar, patchMuteBtn, patchTray, shellSkeleton, titleMarkup } from './shell';

function pairKindsOf(s: GameState): ReadonlySet<ItemKind> {
  const counts = new Map<ItemKind, number>();
  for (const t of s.tray) counts.set(t.kind, (counts.get(t.kind) ?? 0) + 1);
  const out = new Set<ItemKind>();
  for (const [k, n] of counts) if (n === 2) out.add(k);
  return out;
}

function syncTitle(root: HTMLElement, s: GameState): void {
  const existing = root.querySelector<HTMLElement>('[data-title-screen]');
  if (!existing) root.innerHTML = titleMarkup(s);
  else patchMuteBtn(existing, s.save.muted);
}

function ensureStudio(root: HTMLElement, layoutKey: string): HTMLElement | null {
  const cur = root.querySelector<HTMLElement>('[data-studio-layout]');
  const shell = cur?.querySelector<HTMLElement>('.shell');
  if (cur && shell?.dataset['layout'] === layoutKey) return cur;
  root.innerHTML = shellSkeleton(layoutKey);
  return root.querySelector<HTMLElement>('[data-studio-layout]');
}

function syncModal(root: HTMLElement, s: GameState, opts: SyncOpts): void {
  const { canAd, privacyOptions } = opts;
  const layer = root.querySelector<HTMLElement>('[data-modal-layer]');
  if (!layer) return;
  const mSig = JSON.stringify([
    s.modal,
    s.save.theme,
    s.save.muted,
    s.save.bestScore,
    s.save.stars,
    privacyOptions,
    canAd,
  ]);
  if (layer.dataset['msig'] === mSig) return;
  layer.dataset['msig'] = mSig;
  layer.innerHTML = renderOverlayModal(s, canAd, privacyOptions);
}

export function patchLiveHud(root: HTMLElement, s: GameState, shownScore: number): void {
  if (s.modal.kind === 'title') return;
  patchHudAndBar(root, s, shownScore);
  patchSidePanelsLive(root, s, shownScore);
}

export type SyncOpts = Readonly<{ privacyOptions: boolean; canAd: boolean; shownScore: number; deal: boolean }>;

export function syncApp(root: HTMLElement, s: GameState, opts: SyncOpts): void {
  if (s.modal.kind === 'title') {
    syncTitle(root, s);
    return;
  }
  const layoutKey = `${s.spec.wave}:${s.spec.layoutId}`;
  const studio = ensureStudio(root, layoutKey);
  if (!studio) return;
  studio.className = `studio-layout theme-${s.save.theme}${s.combo >= 3 ? ' fever' : ''}`;
  const shell = studio.querySelector<HTMLElement>('.shell');
  if (shell) shell.className = `shell${s.combo >= 3 ? ' fever' : ''}${opts.deal ? ' intro' : ''}`;
  const pairs = pairKindsOf(s);
  patchPyramidBoard(studio, s, pairs, opts.deal);
  patchTray(studio, s, pairs);
  patchBoosters(studio, s, opts.canAd);
  patchHudAndBar(studio, s, opts.shownScore);
  patchSidePanels(studio, s, opts.shownScore);
  syncModal(root, s, opts);
}
