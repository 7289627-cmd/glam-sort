import { cgThemeUnlocked } from '../core/cg-boutique';
import { hardness } from '../core/cg-hard';
import { CG_LAYOUTS } from '../core/cg-layouts';
import { dailyPicture } from '../core/cg-navigation';
import { isNewest, liveStreak } from '../core/cg-stage';
import type { CgModal, CgState } from '../core/cg-types';
import { THEMES } from '../core/meta';
import { ICON } from './icons';
import { phoneSettings } from './phone-settings';
import { itemSrc, seasonText } from './season';
import { renderWinCard, starIcons } from './win-card';

const journeyItems = [
  'latte',
  'heel',
  'macaron',
  'handbag',
  'crown',
  'envelope',
  'ring',
  'perfume',
  'camera',
  'cupcake',
  'lipstick',
  'sunglasses',
  'potion',
  'donut',
  'key',
  'bear',
  'headphones',
  'crown',
  'perfume',
  'ring',
  'bear',
  'loupe',
  'handbag',
  'cupcake',
  'donut',
  'heel',
  'envelope',
  'potion',
  'lipstick',
  'key',
  'headphones',
  'latte',
  'crown',
  'sunglasses',
  'macaron',
  'camera',
];
function stageKind(stage: number, tiles: number): string {
  const hard = hardness(stage, 'journey');
  return `<span class="sc-meta${hard === null ? '' : ' hard'}">${hard ?? `${tiles} Tiles`}</span>`;
}
export function renderStagesMap(s: CgState): string {
  const dailyDone = s.save.dailyDoneDay === s.today;
  const daily = dailyPicture(s);
  const tour = Math.floor((s.save.unlockedStage - 1) / CG_LAYOUTS.length) + 1;
  const progress =
    tour > 1
      ? `<button class="cg-tour" data-act="startStage" data-arg="${s.save.unlockedStage}">TOUR ${tour} · CONTINUE STAGE ${s.save.unlockedStage}</button>`
      : '';
  const board = s.mode === 'journey' ? s : s.parked;
  const cards = CG_LAYOUTS.map((lay, i) => {
    const num = i + 1;
    const unlocked = num <= s.save.unlockedStage;
    const active = board?.spec.wave === num;
    const earned = s.save.stageStars[String(num)] ?? 0;
    return `<button type="button" class="cg-stage-card${unlocked ? ' open' : ' locked'}${active ? ' current' : ''}" data-act="startStage" data-arg="${num}"${unlocked ? '' : ' disabled'}>
      <img alt="" src="${itemSrc(journeyItems[i] ?? 'crown')}"><span class="sc-num">${unlocked ? `STAGE ${num}` : `${ICON.lock} STAGE ${num}`}</span>
      <b class="sc-name">${seasonText(lay.name).toLowerCase()}</b>
      ${stageKind(num, lay.slots.length)}
      <span class="sc-stars">${starIcons(earned)}</span>
    </button>`;
  }).join('');
  return `<section class="cg-map-view" aria-label="Parisian Journey Map">
    <div class="cg-daily-banner">
      <img alt="" src="${itemSrc(journeyItems[CG_LAYOUTS.indexOf(daily)] ?? 'ring')}"><div><span class="cg-tag-gold">DAILY CHALLENGE · ${s.today}</span><h3>${seasonText(daily.name).toLowerCase()}</h3><p>${daily.slots.length} tiles · ${dailyDone ? 'Reward collected' : '+5 ★ and a free Magnet'} · ${liveStreak(s)} day streak</p></div>
      <button type="button" class="cta-btn green cg-daily-go" data-act="startDaily">${ICON.play} ${dailyDone ? 'REPLAY DAILY' : 'PLAY DAILY'}</button>
    </div>
    ${progress}<div class="cg-stage-grid">${cards}</div>
  </section>`;
}

/** Said only when it is close. A full tray holds four kinds or more, so at least four matches are left. */
function soClose(s: CgState): string | null {
  const left = s.totalTriples - s.cleared;
  return left <= 6 && left * 3 <= s.totalTriples ? `ONLY ${left} MATCHES LEFT!` : null;
}
/** What a Continue saves: the wins in a row, the combo, or just the board. */
function whatStays(s: CgState): string {
  if (isNewest(s) && s.save.winStreak > 1) return `keep your ${s.save.winStreak} wins in a row`;
  return s.combo > 1 ? `keep your ×${Math.min(8, s.combo)} streak` : 'play on';
}
function renderRevive(s: CgState, m: Extract<CgModal, { kind: 'revive' }>, canAd: boolean): string {
  const name = s.mode === 'daily' ? 'THE DAILY' : `STAGE ${s.spec.wave}`;
  const headline = soClose(s) ?? (m.beatingBest ? 'NEW RECORD IN PROGRESS!' : `KEEP ${name} GOING?`);
  const cta = canAd
    ? `<button type="button" class="cta-btn green pulse-cta" data-act="reviveAd">${ICON.adPlay} WATCH AD · CONTINUE</button>`
    : `<button type="button" class="cta-btn green pulse-cta" data-act="reviveFree">CONTINUE</button>`;
  return `<div class="modal-backdrop see-tray"><div class="card">
    <div class="pill-tag warn">TRAY FULL</div>
    <h2>${headline}</h2>
    <div class="revive-stat"><b>${s.score.toLocaleString()}</b><span>${s.cleared} of ${s.totalTriples} matches</span></div>
    <div class="mini-meter"><i style="width:${Math.max(8, Math.round((100 * s.cleared) / s.totalTriples))}%"></i></div>
    <p class="lead">Put 3 tiles back on the board and ${whatStays(s)}.</p>
    <div class="btn-stack">${cta}<button type="button" class="cta-btn ghost" data-act="restart">${ICON.restart} TRY AGAIN</button></div>
  </div></div>`;
}

function renderGameOver(s: CgState, m: Extract<CgModal, { kind: 'gameover' }>): string {
  const close = soClose(s);
  return `<div class="modal-backdrop"><div class="card">
    <div class="pill-tag neutral">${s.mode === 'daily' ? 'DAILY' : 'STAGE'} OVER</div>
    ${close === null ? '' : `<h2>${close}</h2>`}
    <div class="win-score">${s.score.toLocaleString()}</div>
    <div class="best-row">${ICON.crown}<span>${m.isNewBest ? 'NEW BEST' : 'BEST'} ${s.save.bestScore.toLocaleString()}</span></div>
    <p class="lead">${seasonText(s.spec.layoutName)} · ${s.save.stars} Boutique ★<br>${isNewest(s) ? 'Your score and your wins in a row start' : 'Your score starts'} again. Your boosters stay.</p>
    <div class="btn-stack">
      <button type="button" class="cta-btn green" data-act="restart">${ICON.restart} TRY AGAIN</button>
      <button type="button" class="cta-btn ghost" data-act="switchTab" data-arg="map">STAGE SELECT</button>
    </div>
  </div></div>`;
}

function themeStatus(active: boolean, unlocked: boolean): string {
  if (active) return 'ACTIVE';
  return unlocked ? 'USE' : `${ICON.lock} BOUTIQUE`;
}

const PHONE = import.meta.env.VITE_PORTAL === 'mobile';
const KEYS = '<span class="keys"> · Keys: Z Undo · M Magnet · S Shuffle · P Settings</span>';
function renderPause(s: CgState): string {
  const themes = THEMES.map((t) => {
    const unlocked = cgThemeUnlocked(s.save.boutique, t.id);
    const active = s.save.theme === t.id;
    const status = themeStatus(active, unlocked);
    return `<button type="button" class="theme-tile${active ? ' active' : ''}" data-act="selectTheme" data-arg="${t.id}"${unlocked ? '' : ' disabled'}>
      <i class="swatch" style="background:${t.swatch}"></i><b>${t.name}</b><span class="t-meta">${status}</span>
    </button>`;
  }).join('');
  const sound = `<button type="button" class="cta-btn ghost" data-act="mute">${s.save.muted ? ICON.mute : ICON.vol} ${s.save.muted ? 'Sound: OFF' : 'Sound: ON'}</button>`;
  const restart = `<button type="button" class="cta-btn ghost" data-act="restart">${ICON.restart} Restart Stage</button>`;
  return `<div class="modal-backdrop"><div class="card wide-card">
    <h2>Studio Settings</h2>
    <p class="lead">${seasonText(s.spec.layoutName)}${PHONE ? '' : KEYS}</p>
    <div class="sec-label">TABLE COLOR</div>
    <div class="theme-grid">${themes}</div>
    <div class="btn-stack">
 <div class="btn-row mix">
 <button class="cta-btn ghost" data-act="music" aria-pressed="${String(!s.save.musicOff)}">Music ${s.save.musicOff ? 'OFF' : 'ON'}</button>
 <button class="cta-btn ghost" data-act="effects" aria-pressed="${String(!s.save.effectsOff)}">SFX ${s.save.effectsOff ? 'OFF' : 'ON'}</button>
 </div>
      <button type="button" class="cta-btn green" data-act="resume">${ICON.play} RESUME</button>
      ${s.tab === 'play' ? `<div class="btn-row">${sound}${restart}</div>` : sound}
    </div>${PHONE ? phoneSettings() : ''}
  </div></div>`;
}

export function renderCgModal(s: CgState, canAd: boolean): string {
  if (s.modal.kind === 'clear') return renderWinCard(s, s.modal);
  if (s.modal.kind === 'revive') return renderRevive(s, s.modal, canAd);
  if (s.modal.kind === 'gameover') return renderGameOver(s, s.modal);
  if (s.modal.kind === 'pause') return renderPause(s);
  return '';
}
