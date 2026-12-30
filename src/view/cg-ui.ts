import { affordableUpgradeCount } from '../core/cg-boutique';
import type { CgState } from '../core/cg-types';
import { COMBO_WINDOW, TRAY_MAX } from '../core/engine';
import type { BoosterId, ItemKind } from '../core/types';
import { patchCgBoard } from './cg-board';
import { renderBoutiqueRoom } from './boutique';
import { renderCgModal, renderStagesMap } from './cg-overlays';
import { ICON } from './icons';
import { patchCgTray } from './collector';
import { lullCard } from './lull-card';
import { celebrate } from './reward';
import { itemSrc, seasonText } from './season';
import { showCurrentStage } from './stage-list';

function pairKindsOf(s: CgState): ReadonlySet<ItemKind> {
  const counts = new Map<ItemKind, number>();
  for (const t of s.tray) counts.set(t.kind, (counts.get(t.kind) ?? 0) + 1);
  const out = new Set<ItemKind>();
  for (const [k, n] of counts) if (n === 2) out.add(k);
  return out;
}

function cgBoostersHtml(): string {
  const items: readonly [BoosterId, string, string, string][] = [
    ['undo', 'Undo', 'sky', 'Z'],
    ['magnet', 'Magnet', 'pink', 'M'],
    ['shuffle', 'Shuffle', 'mint', 'S'],
  ];
  return items
    .map(
      ([id, label, tone, key]) =>
        `<button type="button" class="cg-boost ${tone}" data-act="booster" data-arg="${id}"><span class="cg-b-ic"><img src="./ui/${id}.webp" alt=""></span><span class="cg-b-lbl">${label}</span><kbd class="cg-key">${key}</kbd><b class="b-cnt" data-bcnt="${id}">2</b></button>`,
    )
    .join('');
}

function cgTopbarHtml(): string {
  return `<header class="cg-topbar">
    <div class="cg-top-left">
      <img class="cg-mini-logo" src="./ui/logo.webp" alt="GLAM SORT!" draggable="false" />
      <nav class="cg-nav" aria-label="Game Modes">
        <button type="button" class="cg-tab active" data-act="switchTab" data-arg="play" data-cg-tab="play"><img src="${itemSrc('latte')}" alt="">PLAY</button>
        <button type="button" class="cg-tab" data-act="switchTab" data-arg="map" data-cg-tab="map"><img src="./items/envelope.webp" alt="">STAGES</button>
        <button type="button" class="cg-tab" data-act="startDaily" data-cg-tab="daily"><img src="./items/ring.webp" alt="">DAILY<i class="cg-dot" data-daily-dot hidden></i></button>
        <button type="button" class="cg-tab" data-act="switchTab" data-arg="boutique" data-cg-tab="boutique"><img src="./items/handbag.webp" alt="">BOUTIQUE<b class="cg-badge" data-shop-badge hidden>1</b></button>
      </nav>
    </div>
    <div class="cg-top-center">
      <div class="cg-stage-pill"><span data-cg-stage-lbl>STAGE 1</span><b data-cg-layout-lbl>PARISIAN PAVILION</b><i data-cg-left>0 / 9 matches</i></div>
      <div class="cg-fever-pill" data-cg-fever>
        <img class="flame" src="./ui/fire.webp" alt="Fever"><b class="cg-score-num" data-score>0</b>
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
  const slots = Array.from({ length: TRAY_MAX }, (_, i) => `<div class="cg-tray-slot" data-tray="${i}"></div>`).join(
    '',
  );
  return `<div class="cg-studio" data-cg-studio data-layout="${layoutKey}">
    <h1 class="sr-only">GLAM SORT! 3D</h1>
    ${cgTopbarHtml()}
    <main class="cg-arena" data-cg-arena>
      <div class="cg-play-surface" data-cg-play-surface>
        <div class="cg-tabletop"><div class="cg-stage" data-cg-stage></div></div>
        <footer class="cg-dock">
          <div class="cg-tip"></div><div class="cg-tray-wrap" data-tray-wrap>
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

/** Long numbers get short, always rounded down, so the top bar has room for them: 12.3k, 4.5M. */
function brief(n: number, from: number): string {
  if (n < from) return n.toLocaleString();
  const [size, unit] = n < 1e6 ? [1e3, 'k'] : [1e6, 'M'];
  const part = Math.floor((n / size) * 10) / 10;
  return part >= 1e4 ? '9999M+' : `${part >= 100 ? Math.floor(part) : part}${unit}`;
}
function readout(root: HTMLElement, selector: string, text: string): void {
  const el = root.querySelector(selector);
  if (el && el.textContent !== text) el.textContent = text;
}
export function patchCgHudLive(root: HTMLElement, s: CgState, shownScore: number): void {
  const rounded = Math.round(shownScore);
  readout(root, '[data-score]', brief(rounded, 1e7));
  readout(root, '[data-best]', brief(Math.max(s.save.bestScore, rounded), 1e6));
  readout(root, '[data-stars]', brief(s.save.stars, 1e3));
  readout(root, '[data-combo-num]', `×${Math.min(8, Math.max(1, s.combo))}`);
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
    s.parked?.spec.wave,
    s.save.stars,
    s.save.unlockedStage,
    s.save.stageStars,
    s.save.boutique,
    s.save.dailyDoneDay,
    s.save.dailyStreak,
    s.pendingClear,
  ]);
  if (sub.dataset['svsig'] === svSig) return;
  sub.dataset['svsig'] = svSig;
  sub.innerHTML = s.tab === 'boutique' ? renderBoutiqueRoom(s) : renderStagesMap(s);
  showCurrentStage(sub);
}

// Said above the tray until the first match, on the stages where something new turns up.
function tipFor(s: CgState): readonly [string, string] {
  if (s.mode === 'daily' || s.spec.wave === 3) return ['Frozen tiles', 'Every match melts 2 ice tiles'];
  if (s.spec.wave === 2) return ['Hidden tiles', '? tiles turn over when nothing covers them'];
  return ['Match 3', 'Tap identical tiles'];
}

export type CgSyncOpts = Readonly<{ canAd: boolean; shownScore: number; deal: boolean }>;

function progress(root: HTMLElement, s: CgState): string {
  const left = s.totalTriples - s.cleared;
  const count = `${s.cleared} / ${s.totalTriples} matches`;
  const tip = root.querySelector<HTMLElement>('.cg-tip');
  if (tip) {
    tip.classList.toggle('progress', s.cleared > 0);
    const [head, line] = s.cleared > 0 ? ['Collected', count] : tipFor(s);
    tip.classList.toggle('rule', head === 'Match 3');
    tip.innerHTML = `<span>${head}</span><b>${line}</b>`;
  }
  if (left === 1) return 'Final match!';
  return left > 0 && left <= 3 ? `${left} matches left` : count;
}
function patchCgHeaderMeta(studio: HTMLElement, s: CgState): void {
  const stageLbl = studio.querySelector<HTMLElement>('[data-cg-stage-lbl]');
  if (stageLbl) stageLbl.textContent = s.mode === 'daily' ? 'DAILY' : `STAGE ${s.spec.wave}`;
  const layLbl = studio.querySelector<HTMLElement>('[data-cg-layout-lbl]');
  if (layLbl) layLbl.textContent = seasonText(s.spec.layoutName).toLowerCase();
  const leftLbl = studio.querySelector<HTMLElement>('[data-cg-left]');
  if (leftLbl) leftLbl.textContent = progress(studio, s);
  const mute = studio.querySelector<HTMLElement>('[data-mute-btn]');
  if (mute) mute.innerHTML = s.save.muted ? ICON.mute : ICON.vol;
}

function syncCgModalLayer(root: HTMLElement, s: CgState, canAd: boolean): void {
  const layer = root.querySelector<HTMLElement>('[data-modal-layer]');
  if (!layer) return;
  const lost = s.modal.kind === 'revive' || s.modal.kind === 'gameover';
  const mSig = JSON.stringify([
    s.modal,
    lost && s.score,
    s.save.theme,
    s.save.muted,
    s.save.musicOff,
    s.save.effectsOff,
    s.save.stars,
    s.save.boutique,
    canAd,
  ]);
  if (layer.dataset['msig'] === mSig) return;
  layer.dataset['msig'] = mSig;
  layer.innerHTML = renderCgModal(s, canAd);
  if (s.modal.kind === 'clear') celebrate(layer, s.modal.pts);
  if (lost) lullCard(layer);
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
