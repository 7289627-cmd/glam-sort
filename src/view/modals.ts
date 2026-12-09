import { runBarProgress, THEMES, themeUnlocked } from '../core/meta';
import type { GameState, Modal } from '../core/types';
import { ICON } from './icons';

function renderRevive(s: GameState, m: Extract<Modal, { kind: 'revive' }>, canAd: boolean): string {
  const bar = runBarProgress(s.score, s.tierIndex, s.runBestStart);
  let headline = `KEEP WAVE ${s.spec.wave} ALIVE!`;
  if (m.beatingBest) headline = 'NEW RECORD IN PROGRESS!';
  else if (m.toBest > 0 && m.toBest <= 1200) headline = `ONLY ${m.toBest.toLocaleString()} PTS TO BEST!`;
  const cta = canAd
    ? `<button class="cta-btn green pulse-cta" data-act="reviveAd">${ICON.adPlay} WATCH AD · CLEAR 3 SLOTS</button>`
    : `<button class="cta-btn green pulse-cta" data-act="reviveFree">${ICON.play} CONTINUE · CLEAR 3 SLOTS</button>`;
  return `<div class="modal-backdrop"><div class="card">
    <div class="pill-tag warn">TRAY FULL</div>
    <h2>${headline}</h2>
    <div class="revive-stat"><b>${s.score.toLocaleString()}</b><span>WAVE ${s.spec.wave} · ${bar.tierName}</span></div>
    <div class="mini-meter"><i style="width:${Math.max(12, Math.round(bar.pct))}%"></i></div>
    <p class="lead">Return 3 items to the board and keep your run going.</p>
    <div class="btn-stack">
      ${cta}
      <button class="cta-btn ghost" data-act="giveUp">End Run</button>
    </div>
  </div></div>`;
}

function renderGameOver(s: GameState, m: Extract<Modal, { kind: 'gameover' }>): string {
  const badge = m.isNewBest
    ? '<div class="pill-tag best">NEW BEST SCORE!</div>'
    : '<div class="pill-tag neutral">RUN COMPLETE</div>';
  const sub =
    !m.isNewBest && m.toBest > 0
      ? `<p class="lead">${m.toBest.toLocaleString()} pts away from your ${s.save.bestScore.toLocaleString()} record</p>`
      : `<p class="lead">Reached Wave ${s.spec.wave} · Best Wave ${s.save.bestWave}</p>`;
  return `<div class="modal-backdrop"><div class="card">
    ${badge}
    <div class="win-score">${s.score.toLocaleString()}</div>
    <div class="best-row">${ICON.crown}<span>BEST ${s.save.bestScore.toLocaleString()}</span></div>
    ${sub}
    <div class="btn-stack">
      <button class="cta-btn green" data-act="restart">${ICON.restart} PLAY AGAIN</button>
    </div>
  </div></div>`;
}

function renderThemes(s: GameState): string {
  const tiles = THEMES.map((t) => {
    const unlocked = themeUnlocked(s.save, t.id);
    const active = s.save.theme === t.id;
    let status = `${ICON.lock} ${t.unlockScore.toLocaleString()}`;
    if (active) status = 'ACTIVE';
    else if (unlocked) status = 'USE';
    return `<button class="theme-tile${active ? ' active' : ''}" data-act="selectTheme" data-arg="${t.id}"${unlocked ? '' : ' disabled'}>
      <i class="swatch" style="background:${t.swatch}"></i>
      <b>${t.name}</b>
      <span class="t-meta">${status}</span>
    </button>`;
  }).join('');
  return `<div class="modal-backdrop"><div class="card wide-card">
    <h2>BOARD THEMES</h2>
    <p class="lead">Beat high-score milestones to unlock new palettes.</p>
    <div class="theme-grid">${tiles}</div>
    <button class="cta-btn ghost" data-act="resume">Back to Board</button>
  </div></div>`;
}

function renderPause(s: GameState): string {
  const muteLabel = s.save.muted ? 'Unmute Sound' : 'Mute Sound';
  return `<div class="modal-backdrop"><div class="card">
    <h2>PAUSED</h2>
    <p class="lead">Wave ${s.spec.wave} · Score ${s.score.toLocaleString()}</p>
    <div class="btn-stack">
      <button class="cta-btn green" data-act="resume">${ICON.play} RESUME</button>
      <button class="cta-btn ghost" data-act="openThemes">${ICON.palette} Board Themes</button>
      <button class="cta-btn ghost" data-act="restart">${ICON.restart} New Run</button>
      <button class="cta-btn ghost" data-act="mute">${s.save.muted ? ICON.mute : ICON.vol} ${muteLabel}</button>
    </div>
  </div></div>`;
}

type ModalFn = (s: GameState, canAd: boolean) => string;

const RENDERERS: Readonly<Record<Modal['kind'], ModalFn>> = {
  revive: (s, canAd) => (s.modal.kind === 'revive' ? renderRevive(s, s.modal, canAd) : ''),
  gameover: (s) => (s.modal.kind === 'gameover' ? renderGameOver(s, s.modal) : ''),
  themes: (s) => renderThemes(s),
  pause: (s) => renderPause(s),
  none: () => '',
};

export const renderOverlayModal = (s: GameState, canAd: boolean): string => RENDERERS[s.modal.kind](s, canAd);
