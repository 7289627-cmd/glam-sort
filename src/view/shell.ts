import { TRAY_MAX } from '../core/engine';
import { runBarProgress } from '../core/meta';
import type { BoosterId, GameState, ItemKind, TrayItem } from '../core/types';
import { ICON } from './icons';
import { leftPanelSkeleton, rightPanelSkeleton } from './panels';

export const setImgSrc = (img: HTMLImageElement, src: string, alt: string): void => {
  if (img.getAttribute('src') !== src) img.src = src;
  img.alt = alt;
  img.hidden = false;
};

function boosterBarHtml(): string {
  const boosters: readonly [BoosterId, string, string, string, string][] = [
    ['undo', 'Undo', 'sky', ICON.undo, 'Z'],
    ['magnet', 'Magnet', 'pink', ICON.magnet, 'M'],
    ['shuffle', 'Shuffle', 'mint', ICON.shuffle, 'S'],
  ];
  return boosters
    .map(
      ([id, label, tone, ic, key]) =>
        `<button type="button" class="b-btn ${tone}" data-act="booster" data-arg="${id}"><span class="b-ic-wrap">${ic}</span><span class="b-lbl">${label}</span><kbd class="key-hint">${key}</kbd><b class="b-cnt" data-bcnt="${id}">1</b></button>`,
    )
    .join('');
}

export function shellSkeleton(layoutKey: string): string {
  const slots = Array.from(
    { length: TRAY_MAX },
    (_, i) => `<div class="tray-slot" data-tray="${i}" data-tsig=""><img alt="" draggable="false" hidden /></div>`,
  ).join('');
  return `<div class="studio-layout" data-studio-layout>
    ${leftPanelSkeleton()}
    <div class="shell" data-layout="${layoutKey}">
      <h1 class="sr-only">GLAM SORT!</h1>
      <header class="hud-top">
        <div class="hud-left">
          <div class="best-readout" title="Best Score">${ICON.crown}<span data-best>0</span></div>
          <div class="star-readout" title="Boutique Stars">${ICON.star}<span data-stars>0</span></div>
        </div>
        <div class="score-hero"><b data-score>0</b></div>
        <div class="hud-right">
          <button type="button" class="icon-btn" data-act="mute" data-mute-btn aria-label="Sound">${ICON.vol}</button>
          <button type="button" class="icon-btn" data-act="pause" aria-label="Settings">${ICON.gear}</button>
        </div>
      </header>
      <div class="run-bar-wrap" data-run-bar>
        <div class="run-bar-head">
          <div class="bar-left"><span class="bar-badge" data-wave-lbl>STAGE 1 · WARM UP</span><span class="bar-badge combo" data-combo-pill hidden>${ICON.bolt}<span data-combo-num>×2</span></span></div>
          <span class="bar-goal" data-bar-goal>700</span>
        </div>
        <div class="run-track"><div class="run-fill" data-run-fill style="width:0%"></div><i class="best-pin" data-best-pin hidden></i></div>
      </div>
      <main class="cabinet">
        <div class="board-ribbon"><span class="formation-pill" data-board-formation>BOUTIQUE PYRAMID</span><span class="guide-cue" data-guide-cue hidden>TAP 3 MATCHING LATTES!</span></div>
        <div class="stage-box"><div class="pyramid-stage" data-pyramid-stage></div></div>
      </main>
      <footer class="dock">
        <div class="tray-wrap" data-tray-wrap><div class="danger-pill" data-danger-pill hidden>1 SLOT LEFT</div><div class="tray-slots">${slots}</div></div>
        <div class="booster-bar">${boosterBarHtml()}</div>
      </footer>
    </div>
    ${rightPanelSkeleton()}
  </div><div class="modal-layer" data-modal-layer data-msig=""></div>`;
}

export function titleMarkup(s: GameState): string {
  const best =
    s.save.bestScore > 0
      ? `<div class="title-best">${ICON.crown}<span>${s.save.bestScore.toLocaleString()}</span></div>`
      : '';
  return `<div class="title-screen" data-title-screen>
    <h1 class="sr-only">GLAM SORT!</h1>
    <div class="title-top"><button type="button" class="icon-btn" data-act="mute" data-mute-btn aria-label="Sound">${s.save.muted ? ICON.mute : ICON.vol}</button></div>
    <div class="title-hero">
      <img class="title-logo" src="./ui/logo.webp" alt="GLAM SORT!" draggable="false" />
      <div class="title-props" aria-hidden="true">
        <img class="t-prop p1" src="./items/perfume.webp" alt="" draggable="false" />
        <img class="t-prop p2" src="./items/crown.webp" alt="" draggable="false" />
        <img class="t-prop p3" src="./items/handbag.webp" alt="" draggable="false" />
      </div>
      ${best}
    </div>
    <div class="title-cta-wrap"><button type="button" class="cta-btn green play-hero" data-act="play">${ICON.play} PLAY</button></div>
  </div>`;
}

function patchTraySlot(slot: HTMLElement, it: TrayItem | undefined, pairReady: boolean): void {
  const sig = it ? `${it.uid}:${pairReady ? '1' : '0'}` : 'empty';
  if (slot.dataset['tsig'] === sig) return;
  slot.dataset['tsig'] = sig;
  slot.className = `tray-slot${it ? ' filled' : ''}${pairReady ? ' pair-ready' : ''}`;
  const img = slot.querySelector<HTMLImageElement>('img');
  if (!img) return;
  if (it) setImgSrc(img, `./items/${it.kind}.webp`, it.kind);
  else img.hidden = true;
}

export function patchTray(root: HTMLElement, s: GameState, pairs: ReadonlySet<ItemKind>): void {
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

function boosterBadgeState(n: number, canAd: boolean): readonly [string, string, string] {
  if (n > 0) return [String(n), 'b-cnt', String(n)];
  return canAd ? ['ad', 'b-ad', `${ICON.play}AD`] : ['0', 'b-cnt', '0'];
}

export function patchBoosters(root: HTMLElement, s: GameState, canAd: boolean): void {
  for (const id of ['undo', 'magnet', 'shuffle'] as const) {
    const badge = root.querySelector<HTMLElement>(`[data-bcnt="${id}"]`);
    if (!badge) continue;
    const [sig, cls, html] = boosterBadgeState(s.charges[id], canAd);
    if (badge.dataset['bsig'] === sig) continue;
    badge.dataset['bsig'] = sig;
    badge.className = cls;
    badge.innerHTML = html;
  }
}

export function patchMuteBtn(root: HTMLElement, muted: boolean): void {
  const btn = root.querySelector<HTMLElement>('[data-mute-btn]');
  const key = muted ? '1' : '0';
  if (!btn || btn.dataset['m'] === key) return;
  btn.dataset['m'] = key;
  btn.innerHTML = muted ? ICON.mute : ICON.vol;
}

function goalText(bar: ReturnType<typeof runBarProgress>): string {
  if (bar.beatingBest) return 'NEW BEST!';
  if (bar.toBest > 0 && bar.toBest <= 1500) return `${bar.toBest.toLocaleString()} TO BEST`;
  return bar.nextGoal.toLocaleString();
}

function patchBarLabels(root: HTMLElement, s: GameState, bar: ReturnType<typeof runBarProgress>): void {
  const wLbl = root.querySelector<HTMLElement>('[data-wave-lbl]');
  if (wLbl) wLbl.textContent = `STAGE ${s.spec.wave} · ${bar.tierName}`;
  const cPill = root.querySelector<HTMLElement>('[data-combo-pill]');
  if (cPill) cPill.hidden = s.combo < 2;
  const cNum = root.querySelector<HTMLElement>('[data-combo-num]');
  if (cNum && s.combo >= 2) cNum.textContent = `×${s.combo}`;
  const gEl = root.querySelector<HTMLElement>('[data-bar-goal]');
  if (gEl) {
    gEl.classList.toggle('gold', bar.beatingBest);
    gEl.textContent = goalText(bar);
  }
}

function patchRunBar(root: HTMLElement, s: GameState, rounded: number): void {
  const bar = runBarProgress(rounded, s.tierIndex, s.runBestStart);
  root.querySelector<HTMLElement>('[data-run-bar]')?.classList.toggle('record', bar.beatingBest);
  patchBarLabels(root, s, bar);
  const fill = root.querySelector<HTMLElement>('[data-run-fill]');
  if (fill) fill.style.width = `${bar.pct.toFixed(1)}%`;
  const pin = root.querySelector<HTMLElement>('[data-best-pin]');
  if (pin) {
    pin.hidden = bar.bestPinPct === null;
    if (bar.bestPinPct !== null) pin.style.left = `${bar.bestPinPct}%`;
  }
}

export function patchHudAndBar(root: HTMLElement, s: GameState, shownScore: number): void {
  const rounded = Math.round(shownScore);
  const sc = root.querySelector<HTMLElement>('[data-score]');
  if (sc) sc.textContent = rounded.toLocaleString();
  const bs = root.querySelector<HTMLElement>('[data-best]');
  if (bs) bs.textContent = Math.max(s.save.bestScore, rounded).toLocaleString();
  const st = root.querySelector<HTMLElement>('[data-stars]');
  if (st) st.textContent = String(s.save.stars);
  patchMuteBtn(root, s.save.muted);
  patchRunBar(root, s, rounded);
}
