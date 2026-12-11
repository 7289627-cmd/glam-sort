import { affordableUpgradeCount } from '../core/cg-boutique';
import type { CgState } from '../core/cg-types';
import { COMBO_WINDOW, TRAY_MAX } from '../core/engine';
import type { BoosterId, ItemKind, TrayItem } from '../core/types';
import { patchCgBoard } from './cg-board';
import { renderBoutiqueRoom, renderCgModal, renderStagesMap } from './cg-overlays';
import { ICON } from './icons';
import { setImgSrc } from './shell';

function pairKindsOf(s: CgState): ReadonlySet<ItemKind> {
  const counts = new Map<ItemKind, number>();
  for (const t of s.tray) counts.set(t.kind, (counts.get(t.kind) ?? 0) + 1);
  const out = new Set<ItemKind>();
  for (const [k, n] of counts) if (n === 2) out.add(k);
  return out;
}

function cgBoostersHtml(): string {
  const items: readonly [BoosterId, string, string, string, string][] = [
    ['undo', 'Undo', 'sky', ICON.undo, 'Z'],
    ['magnet', 'Magnet', 'pink', ICON.magnet, 'M'],
    ['shuffle', 'Shuffle', 'mint', ICON.shuffle, 'S'],
  ];
  return items
    .map(
      ([id, label, tone, ic, key]) =>
        `<button type="button" class="cg-boost ${tone}" data-act="booster" data-arg="${id}"><span class="cg-b-ic">${ic}</span><span class="cg-b-lbl">${label}</span><kbd class="cg-key">${key}</kbd><b class="b-cnt" data-bcnt="${id}">2</b></button>`,
    )
    .join('');
}

function cgTopbarHtml(): string {
  return `<header class="cg-topbar">
    <div class="cg-top-left">
      <img class="cg-mini-logo" src="./ui/logo.webp" alt="GLAM SORT!" draggable="false" />
      <nav class="cg-nav" aria-label="Game Modes">
        <button type="button" class="cg-tab active" data-act="switchTab" data-arg="play" data-cg-tab="play">PLAY</button>
        <button type="button" class="cg-tab" data-act="switchTab" data-arg="map" data-cg-tab="map">STAGES</button>
        <button type="button" class="cg-tab" data-act="startDaily" data-cg-tab="daily">DAILY<i class="cg-dot" data-daily-dot hidden></i></button>
        <button type="button" class="cg-tab" data-act="switchTab" data-arg="boutique" data-cg-tab="boutique">BOUTIQUE<b class="cg-badge" data-shop-badge hidden>1</b></button>
      </nav>
    </div>
    <div class="cg-top-center">
      <div class="cg-stage-pill"><span data-cg-stage-lbl>STAGE 1</span><b data-cg-layout-lbl>PARISIAN PAVILION</b><i data-cg-left>27 left</i></div>
      <div class="cg-fever-pill" data-cg-fever>
        <b class="cg-score-num" data-score>0</b>
        <span class="cg-mult-tag" data-combo-num>×1</span>
        <span class="cg-fever-bar"><i data-fever-fill style="width:0%"></i></span>
      </div>
    </div>
    <div class="cg-top-right">
      <div class="cg-stat gold" title="Boutique Stars">${ICON.star}<span data-stars>0</span></div>
      <div class="cg-stat" title="Best Score">${ICON.crown}<span data-best>0</span></div>
      <button type="button" class="icon-btn cg-ic-btn" data-act="mute" data-mute-btn aria-label="Sound">${ICON.vol}</button>
      <button type="button" class="icon-btn cg-ic-btn" data-act="pause" aria-label="Settings">${ICON.gear}</button>
    </div>
  </header>`;
}

function cgSkeleton(layoutKey: string): string {
  const slots = Array.from(
    { length: TRAY_MAX },
    (_, i) => `<div class="cg-tray-slot" data-tray="${i}" data-tsig=""><img alt="" draggable="false" hidden /></div>`,
  ).join('');
  return `<div class="cg-studio" data-cg-studio data-layout="${layoutKey}">
    <h1 class="sr-only">GLAM SORT! 3D</h1>
    ${cgTopbarHtml()}
    <main class="cg-arena" data-cg-arena>
      <div class="cg-play-surface" data-cg-play-surface>
        <div class="cg-tabletop"><div class="cg-stage" data-cg-stage></div></div>
        <footer class="cg-dock">
          <div class="cg-tray-wrap" data-tray-wrap>
            <div class="danger-pill" data-danger-pill hidden>1 SLOT LEFT!</div>
            <div class="cg-tray-slots">${slots}</div>
          </div>
          <div class="cg-boost-row">${cgBoostersHtml()}</div>
        </footer>
      </div>
      <div class="cg-subview" data-cg-subview data-svsig="" hidden></div>
    </main>
  </div><div class="modal-layer" data-modal-layer data-msig=""></div>`;
}

function patchTraySlot(slot: HTMLElement, it: TrayItem | undefined, pairReady: boolean): void {
  const sig = it ? `${it.uid}:${pairReady ? '1' : '0'}` : 'empty';
  if (slot.dataset['tsig'] === sig) return;
  slot.dataset['tsig'] = sig;
  slot.className = `cg-tray-slot${it ? ' filled' : ''}${pairReady ? ' pair-ready' : ''}`;
  const img = slot.querySelector<HTMLImageElement>('img');
  if (!img) return;
  if (it) setImgSrc(img, `./items/${it.kind}.webp`, it.kind);
  else img.hidden = true;
}

function patchCgTray(root: HTMLElement, s: CgState, pairs: ReadonlySet<ItemKind>): void {
  const danger = s.tray.length >= TRAY_MAX - 1;
  root.querySelector<HTMLElement>('[data-tray-wrap]')?.classList.toggle('danger', danger);
  const pill = root.querySelector<HTMLElement>('[data-danger-pill]');
  if (pill) pill.hidden = !danger;
  for (let i = 0; i < TRAY_MAX; i += 1) {
    const slot = root.querySelector<HTMLElement>(`[data-tray="${i}"]`);
    const it = s.tray[i];
    if (slot) patchTraySlot(slot, it, it !== undefined && pairs.has(it.kind));
  }
}

function badgeForCharge(n: number, canAd: boolean): readonly [string, string, string] {
  if (n > 0) return [String(n), 'b-cnt', String(n)];
  return canAd ? ['ad', 'b-ad', `${ICON.play}AD`] : ['0', 'b-cnt', '0'];
}

function patchCgBoosters(root: HTMLElement, s: CgState, canAd: boolean): void {
  for (const id of ['undo', 'magnet', 'shuffle'] as const) {
    const badge = root.querySelector<HTMLElement>(`[data-bcnt="${id}"]`);
    if (!badge) continue;
    const [sig, cls, html] = badgeForCharge(s.charges[id], canAd);
    if (badge.dataset['bsig'] === sig) continue;
    badge.dataset['bsig'] = sig;
    badge.className = cls;
    badge.innerHTML = html;
  }
}

function patchCgTabs(root: HTMLElement, s: CgState): void {
  const activeKey = s.tab === 'play' && s.mode === 'daily' ? 'daily' : s.tab;
  for (const btn of root.querySelectorAll<HTMLElement>('[data-cg-tab]')) {
    btn.classList.toggle('active', btn.dataset['cgTab'] === activeKey);
  }
  const shopCount = affordableUpgradeCount(s.save.stars, s.save.boutique);
  const badge = root.querySelector<HTMLElement>('[data-shop-badge]');
  if (badge) {
    badge.hidden = shopCount === 0;
    badge.textContent = String(shopCount);
  }
  const dot = root.querySelector<HTMLElement>('[data-daily-dot]');
  if (dot) dot.hidden = s.save.dailyDoneDay === s.today;
}

export function patchCgHudLive(root: HTMLElement, s: CgState, shownScore: number): void {
  const rounded = Math.round(shownScore);
  const sc = root.querySelector<HTMLElement>('[data-score]');
  if (sc) sc.textContent = rounded.toLocaleString();
  const bs = root.querySelector<HTMLElement>('[data-best]');
  if (bs) bs.textContent = Math.max(s.save.bestScore, rounded).toLocaleString();
  const st = root.querySelector<HTMLElement>('[data-stars]');
  if (st) st.textContent = String(s.save.stars);
  const mult = Math.min(8, Math.max(1, s.combo));
  const mEl = root.querySelector<HTMLElement>('[data-combo-num]');
  if (mEl) mEl.textContent = `×${mult}`;
  const fEl = root.querySelector<HTMLElement>('[data-fever-fill]');
  if (fEl) {
    const pct = s.combo > 0 ? Math.max(0, Math.min(100, (s.comboLeft / COMBO_WINDOW) * 100)) : 0;
    fEl.style.width = `${pct.toFixed(1)}%`;
  }
  root.querySelector<HTMLElement>('[data-cg-fever]')?.classList.toggle('hot', s.combo >= 3);
}

function syncCgSubview(root: HTMLElement, s: CgState): void {
  const playSurf = root.querySelector<HTMLElement>('[data-cg-play-surface]');
  const sub = root.querySelector<HTMLElement>('[data-cg-subview]');
  if (!playSurf || !sub) return;
  const isPlay = s.tab === 'play';
  playSurf.hidden = !isPlay;
  sub.hidden = isPlay;
  if (isPlay) return;
  const svSig = JSON.stringify([
    s.today,
    s.tab,
    s.mode,
    s.spec.wave,
    s.save.stars,
    s.save.unlockedStage,
    s.save.stageStars,
    s.save.boutique,
    s.save.dailyDoneDay,
    s.save.dailyStreak,
  ]);
  if (sub.dataset['svsig'] === svSig) return;
  sub.dataset['svsig'] = svSig;
  sub.innerHTML = s.tab === 'boutique' ? renderBoutiqueRoom(s) : renderStagesMap(s);
}

export type CgSyncOpts = Readonly<{ canAd: boolean; shownScore: number; deal: boolean }>;

function patchCgHeaderMeta(studio: HTMLElement, s: CgState): void {
  const stageLbl = studio.querySelector<HTMLElement>('[data-cg-stage-lbl]');
  if (stageLbl) stageLbl.textContent = s.mode === 'daily' ? 'DAILY' : `STAGE ${s.spec.wave}`;
  const layLbl = studio.querySelector<HTMLElement>('[data-cg-layout-lbl]');
  if (layLbl) layLbl.textContent = s.spec.layoutName;
  const leftLbl = studio.querySelector<HTMLElement>('[data-cg-left]');
  if (leftLbl) leftLbl.textContent = `${s.tiles.length} left`;
  const mute = studio.querySelector<HTMLElement>('[data-mute-btn]');
  if (mute) mute.innerHTML = s.save.muted ? ICON.mute : ICON.vol;
}

function syncCgModalLayer(root: HTMLElement, s: CgState, canAd: boolean): void {
  const layer = root.querySelector<HTMLElement>('[data-modal-layer]');
  if (!layer) return;
  const mSig = JSON.stringify([s.modal, s.save.theme, s.save.muted, s.save.stars, s.save.boutique, canAd]);
  if (layer.dataset['msig'] === mSig) return;
  layer.dataset['msig'] = mSig;
  layer.innerHTML = renderCgModal(s, canAd);
}

export function syncCgApp(root: HTMLElement, s: CgState, opts: CgSyncOpts): void {
  const layoutKey = `${s.mode}:${s.spec.wave}:${s.spec.layoutId}`;
  let studio = root.querySelector<HTMLElement>('[data-cg-studio]');
  if (studio?.dataset['layout'] !== layoutKey) {
    root.innerHTML = cgSkeleton(layoutKey);
    studio = root.querySelector<HTMLElement>('[data-cg-studio]');
  }
  if (!studio) return;
  studio.className = `cg-studio theme-${s.save.theme}${s.combo >= 3 ? ' fever' : ''}`;
  patchCgHeaderMeta(studio, s);
  const pairs = pairKindsOf(s);
  patchCgTabs(studio, s);
  patchCgBoard(studio, s, pairs, opts.deal);
  patchCgTray(studio, s, pairs);
  patchCgBoosters(studio, s, opts.canAd);
  patchCgHudLive(studio, s, opts.shownScore);
  syncCgSubview(studio, s);
  syncCgModalLayer(root, s, opts.canAd);
}
