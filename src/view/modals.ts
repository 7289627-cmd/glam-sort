import { runBarProgress, THEMES, themeUnlocked } from '../core/meta';
import type { GameState, Modal } from '../core/types';
import { ICON } from './icons';

function renderRevive(s: GameState, m: Extract<Modal, { kind: 'revive' }>, canAd: boolean): string {
  const bar = runBarProgress(s.score, s.tierIndex, s.runBestStart);
  let headline = `KEEP STAGE ${s.spec.wave} ALIVE!`;
  if (m.beatingBest) headline = 'NEW RECORD IN PROGRESS!';
  else if (m.toBest > 0 && m.toBest <= 1200) headline = `ONLY ${m.toBest.toLocaleString()} PTS TO BEST!`;
  const cta = canAd
    ? `<button type="button" class="cta-btn green pulse-cta" data-act="reviveAd">${ICON.adPlay} WATCH AD · CLEAR 3 SLOTS</button>`
    : `<button type="button" class="cta-btn green pulse-cta" data-act="reviveFree">${ICON.play} CONTINUE · CLEAR 3 SLOTS</button>`;
  return `<div class="modal-backdrop"><div class="card">
    <div class="pill-tag warn">TRAY FULL</div>
    <h2>${headline}</h2>
    <div class="revive-stat"><b>${s.score.toLocaleString()}</b><span>STAGE ${s.spec.wave} · ${s.spec.layoutName}</span></div>
    <div class="mini-meter"><i style="width:${Math.max(12, Math.round(bar.pct))}%"></i></div>
    <p class="lead">Return 3 items to the stack and keep your run going.</p>
    <div class="btn-stack">
      ${cta}
      <button type="button" class="cta-btn ghost" data-act="giveUp">End Run</button>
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
      : `<p class="lead">Reached Stage ${s.spec.wave} · ${s.save.stars} Boutique Stars</p>`;
  return `<div class="modal-backdrop"><div class="card">
    ${badge}
    <div class="win-score">${s.score.toLocaleString()}</div>
    <div class="best-row">${ICON.crown}<span>BEST ${s.save.bestScore.toLocaleString()}</span></div>
    ${sub}
    <div class="btn-stack">
      <button type="button" class="cta-btn green" data-act="restart">${ICON.restart} PLAY AGAIN</button>
    </div>
  </div></div>`;
}

function renderThemeRow(s: GameState): string {
  return THEMES.map((t) => {
    const unlocked = themeUnlocked(s.save, t.id);
    const active = s.save.theme === t.id;
    let status = `${ICON.lock} ${t.unlockScore.toLocaleString()}`;
    if (active) status = 'ACTIVE';
    else if (unlocked) status = 'USE';
    return `<button type="button" class="theme-tile${active ? ' active' : ''}" data-act="selectTheme" data-arg="${t.id}"${unlocked ? '' : ' disabled'}>
      <i class="swatch" style="background:${t.swatch}"></i>
      <b>${t.name}</b>
      <span class="t-meta">${status}</span>
    </button>`;
  }).join('');
}

function renderPause(s: GameState, options: boolean): string {
  const muteLabel = s.save.muted ? 'Sound: OFF' : 'Sound: ON';
  const privacy =
    import.meta.env.VITE_PORTAL === 'mobile'
      ? '<a class="policy-link" href="https://7289627-cmd.github.io/glam-sort/privacy-policy.html" target="_blank" rel="noopener noreferrer">Privacy Policy</a>'
      : '';
  return `<div class="modal-backdrop"><div class="card wide-card">
    <h2>SETTINGS</h2>
    <p class="lead">Stage ${s.spec.wave} (${s.spec.layoutName}) · Score ${s.score.toLocaleString()}</p>
    <div class="sec-label">STUDIO PALETTE</div>
    <div class="theme-grid">${renderThemeRow(s)}</div>
    <div class="btn-stack">
      <button type="button" class="cta-btn green" data-act="resume">${ICON.play} RESUME</button>
      <div class="btn-row">
        <button type="button" class="cta-btn ghost" data-act="mute">${s.save.muted ? ICON.mute : ICON.vol} ${muteLabel}</button>
        <button type="button" class="cta-btn ghost" data-act="restart">${ICON.restart} New Run</button>
      </div>
    </div>${options ? '<button type="button" class="cta-btn ghost" data-act="privacyOptions">Privacy Options</button>' : ''}${privacy}
  </div></div>`;
}

type ModalFn = (s: GameState, canAd: boolean, options: boolean) => string;

const RENDERERS: Readonly<Record<Modal['kind'], ModalFn>> = {
  revive: (s, canAd) => (s.modal.kind === 'revive' ? renderRevive(s, s.modal, canAd) : ''),
  gameover: (s) => (s.modal.kind === 'gameover' ? renderGameOver(s, s.modal) : ''),
  pause: (s, _, options) => renderPause(s, options),
  title: () => '',
  none: () => '',
};

export const renderOverlayModal = (s: GameState, canAd: boolean, options: boolean): string =>
  RENDERERS[s.modal.kind](s, canAd, options);
