import { COMBO_WINDOW } from '../core/engine';
import { BOUTIQUE_ROOMS, THEMES, themeUnlocked, tierAt, unlockedRoomCount } from '../core/meta';
import type { GameState } from '../core/types';
import { ICON } from './icons';

export function leftPanelSkeleton(): string {
  const rooms = BOUTIQUE_ROOMS.map(
    (r) =>
      `<div class="room-card" data-room="${r.id}"><img src="./items/${r.item}.webp" alt="${r.name}" draggable="false" /><span class="room-name">${r.name}</span><b class="room-req" data-room-req="${r.id}">${r.starsNeed}★</b></div>`,
  ).join('');
  const swatches = THEMES.map(
    (t) =>
      `<button type="button" class="mini-swatch" data-act="selectTheme" data-arg="${t.id}" data-swatch="${t.id}" title="${t.name}" style="--sw:${t.swatch}"></button>`,
  ).join('');
  return `<aside class="side-panel left-panel" aria-label="Boutique Showcase">
    <div class="panel-card brand-card">
      <img class="side-logo" src="./ui/logo.webp" alt="GLAM SORT!" draggable="false" />
      <div class="stage-meta">
        <span class="stage-kicker" data-side-wave>STAGE 1</span>
        <strong class="stage-name" data-side-layout>BOUTIQUE PYRAMID</strong>
        <div class="stage-pills">
          <span class="stat-chip">${ICON.layers}<b data-side-left>21</b> left</span>
          <span class="stat-chip ice-chip" data-side-ice-wrap hidden>${ICON.ice}<b data-side-ice>0</b> ice</span>
          <span class="stat-chip mys-chip" data-side-mys-wrap hidden>${ICON.question}<b data-side-mys>0</b> hidden</span>
        </div>
      </div>
    </div>
    <div class="panel-card">
      <div class="panel-head"><span>BOUTIQUE VAULT</span><b class="star-tally" data-side-stars>${ICON.star}<span>0</span></b></div>
      <div class="room-grid">${rooms}</div>
      <div class="room-foot" data-room-foot>1 / 6 Suites Unlocked</div>
    </div>
    <div class="panel-card compact">
      <div class="panel-head"><span>STUDIO PALETTE</span></div>
      <div class="swatch-row">${swatches}</div>
    </div>
  </aside>`;
}

export function rightPanelSkeleton(): string {
  return `<aside class="side-panel right-panel" aria-label="Fever & Milestones">
    <div class="panel-card fever-card" data-fever-card>
      <div class="panel-head"><span>FEVER MULTIPLIER</span><b class="fever-mult" data-fever-mult>×1</b></div>
      <div class="fever-track"><div class="fever-fill" data-fever-fill style="width:0%"></div></div>
      <p class="panel-note" data-fever-note>Match triples fast to chain up to ×8!</p>
    </div>
    <div class="panel-card">
      <div class="panel-head"><span>MILESTONE REWARDS</span></div>
      <div class="ladder-list" data-ladder-list></div>
    </div>
    <div class="panel-card compact">
      <div class="panel-head"><span>STAGE TWISTS</span></div>
      <ul class="twist-list">
        <li><b>3D Stack</b><span>Unblock upper tiles to reach lower layers</span></li>
        <li><b>Mystery ?</b><span>Flips open once uncovered</span></li>
        <li><b>Crystal Ice</b><span>Match any triple to shatter 2 ice locks</span></li>
      </ul>
    </div>
    <div class="panel-card compact">
      <div class="panel-head"><span>SHORTCUTS</span></div>
      <div class="key-grid">
        <span><kbd>Z</kbd> Undo</span>
        <span><kbd>M</kbd> Magnet</span>
        <span><kbd>S</kbd> Shuffle</span>
        <span><kbd>Esc</kbd> Pause</span>
      </div>
    </div>
  </aside>`;
}

function patchLeftPanel(root: HTMLElement, s: GameState): void {
  const wave = root.querySelector<HTMLElement>('[data-side-wave]');
  if (wave) wave.textContent = `STAGE ${s.spec.wave}`;
  const lay = root.querySelector<HTMLElement>('[data-side-layout]');
  if (lay) lay.textContent = s.spec.layoutName;
  const left = root.querySelector<HTMLElement>('[data-side-left]');
  if (left) left.textContent = String(s.tiles.length);
  const iceCnt = s.tiles.filter((t) => t.ice).length;
  const mysCnt = s.tiles.filter((t) => t.mystery).length;
  const iceWrap = root.querySelector<HTMLElement>('[data-side-ice-wrap]');
  if (iceWrap) iceWrap.hidden = iceCnt === 0;
  const iceEl = root.querySelector<HTMLElement>('[data-side-ice]');
  if (iceEl) iceEl.textContent = String(iceCnt);
  const mysWrap = root.querySelector<HTMLElement>('[data-side-mys-wrap]');
  if (mysWrap) mysWrap.hidden = mysCnt === 0;
  const mysEl = root.querySelector<HTMLElement>('[data-side-mys]');
  if (mysEl) mysEl.textContent = String(mysCnt);
}

function patchRooms(root: HTMLElement, s: GameState): void {
  const starsSpan = root.querySelector<HTMLElement>('[data-side-stars] span');
  if (starsSpan) starsSpan.textContent = String(s.save.stars);
  const foot = root.querySelector<HTMLElement>('[data-room-foot]');
  if (foot) foot.textContent = `${unlockedRoomCount(s.save.stars)} / ${BOUTIQUE_ROOMS.length} Suites Unlocked`;
  for (const r of BOUTIQUE_ROOMS) {
    const card = root.querySelector<HTMLElement>(`[data-room="${r.id}"]`);
    const unlocked = s.save.stars >= r.starsNeed;
    if (card) card.classList.toggle('unlocked', unlocked);
    const req = root.querySelector<HTMLElement>(`[data-room-req="${r.id}"]`);
    if (req) req.textContent = unlocked ? 'OPEN' : `${r.starsNeed}★`;
  }
}

function patchSwatches(root: HTMLElement, s: GameState): void {
  for (const t of THEMES) {
    const sw = root.querySelector<HTMLButtonElement>(`[data-swatch="${t.id}"]`);
    if (!sw) continue;
    sw.disabled = !themeUnlocked(s.save, t.id);
    sw.classList.toggle('active', s.save.theme === t.id);
  }
}

function patchLadder(root: HTMLElement, s: GameState, rounded: number): void {
  const list = root.querySelector<HTMLElement>('[data-ladder-list]');
  if (!list) return;
  const sig = `${s.tierIndex}:${rounded >= tierAt(s.tierIndex).goal ? 1 : 0}`;
  if (list.dataset['lsig'] === sig) return;
  list.dataset['lsig'] = sig;
  const start = Math.max(0, s.tierIndex - 1);
  const items: string[] = [];
  for (let i = start; i < start + 3; i += 1) {
    const t = tierAt(i);
    const done = i < s.tierIndex;
    const cur = i === s.tierIndex;
    items.push(
      `<div class="ladder-row${done ? ' done' : ''}${cur ? ' current' : ''}"><span class="l-name">${done ? ICON.check : ICON.bolt}${t.name}</span><b class="l-goal">${t.goal.toLocaleString()}</b><i class="l-rew">+${t.reward}</i></div>`,
    );
  }
  list.innerHTML = items.join('');
}

export function patchSidePanelsLive(root: HTMLElement, s: GameState, shownScore: number): void {
  const mult = Math.min(8, Math.max(1, s.combo));
  const pct = s.combo > 0 ? Math.max(0, Math.min(100, (s.comboLeft / COMBO_WINDOW) * 100)) : 0;
  const card = root.querySelector<HTMLElement>('[data-fever-card]');
  if (card) card.classList.toggle('hot', s.combo >= 3);
  const mEl = root.querySelector<HTMLElement>('[data-fever-mult]');
  if (mEl) mEl.textContent = `×${mult}`;
  const fEl = root.querySelector<HTMLElement>('[data-fever-fill]');
  if (fEl) fEl.style.width = `${pct.toFixed(1)}%`;
  const nEl = root.querySelector<HTMLElement>('[data-fever-note]');
  if (nEl) {
    nEl.textContent = s.combo >= 3 ? 'FEVER ACTIVE! Massive score boost!' : 'Match triples fast to chain up to ×8!';
  }
  patchLadder(root, s, Math.round(shownScore));
}

export function patchSidePanels(root: HTMLElement, s: GameState, shownScore: number): void {
  patchLeftPanel(root, s);
  patchRooms(root, s);
  patchSwatches(root, s);
  patchSidePanelsLive(root, s, shownScore);
}
