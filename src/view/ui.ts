import { COMBO_WINDOW, TRAY_MAX } from '../core/engine';
import { runBarProgress } from '../core/meta';
import type { BoosterId, Cell, GameState, ItemKind } from '../core/types';
import { ICON } from './icons';
import { renderOverlayModal } from './modals';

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

function cellAccent(c: Cell, kind: ItemKind, x: CellCtx): readonly [string, string] {
  if (x.guide && c.id < 3 && kind === 'latte') return [' guide', '<span class="tap-tag">TAP</span>'];
  if (x.pairs.has(kind)) return [' pair-glow', ''];
  return [x.idle === kind ? ' idle-hint' : '', ''];
}

function renderCell(c: Cell, x: CellCtx): string {
  const top = c.stack[0];
  if (!top) return `<div class="cell cleared" data-cell-box="${c.id}"><div class="shelf-lip"></div></div>`;
  const next = c.stack[1];
  const peek = next ? `<img class="peek-one" src="./items/${next.kind}.webp" alt="" draggable="false" />` : '';
  const depth = c.stack.length > 1 ? `<i class="depth-badge">+${c.stack.length - 1}</i>` : '';
  const [accent, tag] = cellAccent(c, top.kind, x);
  const delay = (c.id * 0.29).toFixed(2);
  const dealCls = x.deal ? ' deal' : '';
  return `<div class="cell" data-cell-box="${c.id}">${depth}${peek}<button class="slot item-btn${accent}${dealCls}" style="--d:${delay}s;--i:${c.id}" data-act="pick" data-cell="${c.id}" aria-label="${top.kind}">${tag}<img src="./items/${top.kind}.webp" alt="${top.kind}" draggable="false" /></button><div class="shelf-lip"></div></div>`;
}

function renderTray(s: GameState, pairs: ReadonlySet<ItemKind>): string {
  const danger = s.tray.length >= TRAY_MAX - 1;
  const cells = Array.from({ length: TRAY_MAX }, (_, i) => {
    const it = s.tray[i];
    const cls = `tray-slot${it ? ' filled' : ''}${it && pairs.has(it.kind) ? ' pair-ready' : ''}`;
    return `<div class="${cls}" data-tray="${i}">${it ? `<img src="./items/${it.kind}.webp" alt="${it.kind}" draggable="false" />` : ''}</div>`;
  }).join('');
  return `<div class="tray-wrap${danger ? ' danger' : ''}">${danger ? '<div class="danger-pill">1 SLOT LEFT</div>' : ''}<div class="tray-slots">${cells}</div></div>`;
}

function boosterBadge(n: number, canAd: boolean): string {
  if (n > 0) return `<b class="b-cnt">${n}</b>`;
  return canAd ? `<b class="b-ad">${ICON.play}AD</b>` : '<b class="b-cnt">0</b>';
}

function renderBoosters(s: GameState, canAd: boolean): string {
  const list: readonly [BoosterId, string, string, string][] = [
    ['undo', 'Undo', 'sky', ICON.undo],
    ['magnet', 'Magnet', 'pink', ICON.magnet],
    ['shuffle', 'Shuffle', 'mint', ICON.shuffle],
  ];
  return `<div class="booster-bar">${list
    .map(([id, label, tone, ic]) => {
      const n = s.charges[id];
      return `<button class="b-btn ${tone}${n === 0 && canAd ? ' ad-ready' : ''}" data-act="booster" data-arg="${id}"><span class="b-ic-wrap">${ic}</span><span class="b-lbl">${label}</span>${boosterBadge(n, canAd)}</button>`;
    })
    .join('')}</div>`;
}

function renderRunBar(s: GameState, shownScore: number): string {
  const bar = runBarProgress(Math.round(shownScore), s.tierIndex, s.runBestStart);
  const comboTag = s.combo >= 2 ? `<span class="bar-badge combo">${ICON.bolt}×${s.combo}</span>` : '';
  let right = bar.nextGoal.toLocaleString();
  if (bar.beatingBest) right = 'NEW BEST!';
  else if (bar.toBest > 0 && bar.toBest <= 1500) right = `${bar.toBest.toLocaleString()} TO BEST`;
  const pin =
    bar.bestPinPct !== null ? `<i class="best-pin" style="left:${bar.bestPinPct}%" title="Best Score"></i>` : '';
  return `<div class="run-bar-wrap${bar.beatingBest ? ' record' : ''}" data-run-bar>
    <div class="run-bar-head">
      <div class="bar-left"><span class="bar-badge">WAVE ${s.spec.wave} · ${bar.tierName}</span>${comboTag}</div>
      <span class="bar-goal${bar.beatingBest ? ' gold' : ''}" data-bar-goal>${right}</span>
    </div>
    <div class="run-track">
      <div class="run-fill" data-run-fill style="width:${bar.pct.toFixed(1)}%"></div>
      ${pin}
    </div>
  </div>`;
}

function renderTitle(s: GameState): string {
  const best =
    s.save.bestScore > 0
      ? `<div class="title-best">${ICON.crown}<span>${s.save.bestScore.toLocaleString()}</span></div>`
      : '';
  return `<div class="title-screen">
    <h1 class="sr-only">GLAM SORT!</h1>
    <div class="title-top">
      <button class="icon-btn" data-act="mute" aria-label="Sound">${s.save.muted ? ICON.mute : ICON.vol}</button>
    </div>
    <div class="title-hero">
      <img class="title-logo" src="./ui/logo.webp" alt="GLAM SORT!" draggable="false" />
      <div class="title-props" aria-hidden="true">
        <img class="t-prop p1" src="./items/perfume.webp" alt="" draggable="false" />
        <img class="t-prop p2" src="./items/crown.webp" alt="" draggable="false" />
        <img class="t-prop p3" src="./items/handbag.webp" alt="" draggable="false" />
      </div>
      ${best}
    </div>
    <div class="title-cta-wrap">
      <button class="cta-btn green play-hero" data-act="play">${ICON.play} PLAY</button>
    </div>
  </div>`;
}

export function patchLiveHud(root: HTMLElement, s: GameState, shownScore: number): void {
  const sc = root.querySelector('[data-score]');
  if (sc) sc.textContent = Math.round(shownScore).toLocaleString();
  const bs = root.querySelector('[data-best]');
  if (bs) bs.textContent = Math.max(s.save.bestScore, Math.round(shownScore)).toLocaleString();
  const fill = root.querySelector('[data-run-fill]');
  if (fill instanceof HTMLElement) {
    const bar = runBarProgress(Math.round(shownScore), s.tierIndex, s.runBestStart);
    fill.style.width = `${bar.pct.toFixed(1)}%`;
  }
  const fuse = root.querySelector('[data-fuse]');
  if (fuse instanceof HTMLElement) {
    const pct = s.combo >= 2 ? Math.max(0, Math.min(100, (s.comboLeft / COMBO_WINDOW) * 100)) : 0;
    fuse.style.width = `${pct}%`;
  }
}

export function renderApp(s: GameState, canAd: boolean, shownScore: number, deal: boolean): string {
  if (s.modal.kind === 'title') return renderTitle(s);
  const guide = s.spec.wave === 1 && s.cleared === 0 && s.modal.kind === 'none';
  const hot = s.combo >= 3;
  const pairs = pairKindsOf(s);
  const ctx: CellCtx = { guide, pairs, idle: idleHintKind(s, guide), deal };
  const bestShown = Math.max(s.save.bestScore, Math.round(shownScore));
  return `<div class="shell theme-${s.save.theme}${hot ? ' fever' : ''}${deal ? ' intro' : ''}">
    <h1 class="sr-only">GLAM SORT!</h1>
    <header class="hud-top">
      <div class="best-readout" title="Best Score">${ICON.crown}<span data-best>${bestShown.toLocaleString()}</span></div>
      <div class="score-hero"><b data-score>${Math.round(shownScore).toLocaleString()}</b></div>
      <div class="hud-right">
        <button class="icon-btn" data-act="mute" aria-label="Sound">${s.save.muted ? ICON.mute : ICON.vol}</button>
        <button class="icon-btn" data-act="pause" aria-label="Settings">${ICON.gear}</button>
      </div>
    </header>
    ${renderRunBar(s, shownScore)}
    <main class="cabinet grid-${s.spec.cols}">${s.cells.map((c) => renderCell(c, ctx)).join('')}</main>
    <footer class="dock">${renderTray(s, pairs)}${renderBoosters(s, canAd)}</footer>
  </div>${renderOverlayModal(s, canAd)}`;
}
