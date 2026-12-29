import {
  affordableUpgradeCount,
  BOUTIQUE_STATIONS,
  cgThemeUnlocked,
  MAX_BOUTIQUE_UPGRADES,
  nextUpgradeCost,
  nextUpgradeReward,
  totalBoutiqueUpgrades,
} from '../core/cg-boutique';
import { CG_LAYOUTS } from '../core/cg-layouts';
import { stageAhead } from '../core/cg-navigation';
import { liveStreak } from '../core/cg-stage';
import type { CgModal, CgState } from '../core/cg-types';
import { runBarProgress, THEMES } from '../core/meta';
import { fixture } from './salon';
import { ICON } from './icons';
import { phoneSettings } from './phone-settings';
import { itemSrc, seasonText } from './season';

function starIcons(n: number): string {
  return [1, 2, 3].map((i) => `<span class="cg-st${i <= n ? ' lit' : ''}">${ICON.star}</span>`).join('');
}

function renderStationCard(s: CgState, st: (typeof BOUTIQUE_STATIONS)[number]): string {
  const lv = s.save.boutique[st.id];
  const cost = nextUpgradeCost(st, lv);
  const canBuy = cost !== null && s.save.stars >= cost;
  const reward = nextUpgradeReward(st, lv);
  const tierLbl = lv === 0 ? 'Preview' : (st.tiers[lv - 1] ?? st.tiers[2]);
  const cta =
    cost === null
      ? '<span class="st-max">MAXED ★</span>'
      : `<span class="st-cost${canBuy ? ' ready' : ''}">${ICON.star}${cost} · +1 ${reward.toUpperCase()}</span>`;
  return `<button type="button" class="cg-station lv-${lv}${canBuy ? ' can-buy' : ''}" data-act="upgradeStation" data-arg="${st.id}" data-station="${st.id}" ${canBuy ? '' : ' disabled'}>
    <span class="st-pedestal">${fixture(st, lv)}</span>
    <span class="st-info"><b>${seasonText(st.name)}</b><i>${tierLbl}</i><span class="st-stars">${starIcons(lv)}</span>${cta}</span>
  </button>`;
}

export function renderBoutiqueRoom(s: CgState): string {
  const done = totalBoutiqueUpgrades(s.save.boutique);
  const pct = Math.round((done / MAX_BOUTIQUE_UPGRADES) * 100);
  const hotspots = BOUTIQUE_STATIONS.map((st) => renderStationCard(s, st)).join('');
  return `<section class="cg-boutique-view" aria-label="Parisian Boutique Makeover">
    <div class="cg-room-head">
      <div class="cg-room-title"><h2>${seasonText('La Boutique')}</h2><p>Win stars to decorate your Paris salon and earn boosters.</p></div>
      <div class="cg-room-prog"><span>${done} / ${MAX_BOUTIQUE_UPGRADES} Upgrades</span><div class="cg-prog-track"><i style="width:${pct}%"></i></div></div>
      <button type="button" class="cta-btn green cg-room-play" data-act="switchTab" data-arg="play">${ICON.play} PLAY STAGE ${stageAhead(s)}</button>
    </div>
    <div class="cg-room-canvas"><div class="salon-window" aria-hidden="true"></div>${hotspots}</div>
  </section>`;
}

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
export function renderStagesMap(s: CgState): string {
  const dailyDone = s.save.dailyDoneDay === s.today;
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
      <span class="sc-meta">${lay.slots.length} Tiles</span>
      <span class="sc-stars">${starIcons(earned)}</span>
    </button>`;
  }).join('');
  return `<section class="cg-map-view" aria-label="Parisian Journey Map">
    <div class="cg-daily-banner">
      <img alt="" src="./items/ring.webp"><div><span class="cg-tag-gold">DAILY CHALLENGE · ${s.today}</span><h3>${seasonText('Royal Prism')}</h3><p>48 tiles · ${dailyDone ? 'Reward collected' : '+5 ★ and a free Magnet'} · ${liveStreak(s)} day streak</p></div>
      <button type="button" class="cta-btn green cg-daily-go" data-act="startDaily">${ICON.play} ${dailyDone ? 'REPLAY DAILY' : 'PLAY DAILY'}</button>
    </div>
    ${progress}<div class="cg-stage-grid">${cards}</div>
  </section>`;
}

// What the missing stars would have taken.
function starRule(stars: number): string {
  if (stars >= 3) return '';
  return `<p class="cg-star-rule">${stars < 2 ? 'No Continue: 2 stars.<br>' : ''}End on a combo: 3 stars.</p>`;
}

function renderClearModal(s: CgState, m: Extract<CgModal, { kind: 'clear' }>): string {
  const canShop = affordableUpgradeCount(s.save.stars, s.save.boutique) > 0;
  const bonus = m.bonusStars > 0 ? `<span class="cg-bonus-pill">+${m.bonusStars}★ DAILY BONUS + 1 MAGNET!</span>` : '';
  const shopBtn = canShop
    ? `<button type="button" class="cta-btn cg-gold-btn" data-act="switchTab" data-arg="boutique">${ICON.star} DECORATE BOUTIQUE (${s.save.stars}★)</button>`
    : '';
  return `<div class="modal-backdrop"><div class="card cg-clear-card">
    <div class="pill-tag best">${m.isDaily ? 'DAILY COMPLETE!' : `STAGE ${m.stage} CLEAR!`}</div>
    <div class="cg-clear-stars">${starIcons(m.stars)}</div>
    ${starRule(m.stars)}
    <h2>${seasonText(m.layoutName).toLowerCase()}</h2>
    <div class="win-score">+${m.pts.toLocaleString()}</div>
    <p class="lead">Earned +${m.stars + m.bonusStars}★ · <span data-bank>Star Bank ${s.save.stars}★</span></p>
    ${bonus}
    <div class="btn-stack">
      <button type="button" class="cta-btn green pulse-cta" data-act="nextStage">${ICON.play} ${m.isDaily ? 'CONTINUE JOURNEY' : `PLAY STAGE ${m.stage + 1}`}</button>
      ${shopBtn}
    </div>
  </div></div>`;
}

function renderRevive(s: CgState, m: Extract<CgModal, { kind: 'revive' }>, canAd: boolean): string {
  const bar = runBarProgress(s.score, s.tierIndex, s.runBestStart);
  const daily = s.mode === 'daily';
  const name = daily ? 'THE DAILY' : `STAGE ${s.spec.wave}`;
  const headline = m.beatingBest ? 'NEW RECORD IN PROGRESS!' : `KEEP ${name} GOING?`;
  const cta = canAd
    ? `<button type="button" class="cta-btn green pulse-cta" data-act="reviveAd">${ICON.adPlay} WATCH AD · CONTINUE</button>`
    : `<button type="button" class="cta-btn green pulse-cta" data-act="reviveFree">CONTINUE</button>`;
  return `<div class="modal-backdrop see-tray"><div class="card">
    <div class="pill-tag warn">TRAY FULL</div>
    <h2>${headline}</h2>
    <div class="revive-stat"><b>${s.score.toLocaleString()}</b><span>${seasonText(s.spec.layoutName)}</span></div>
    <div class="mini-meter"><i style="width:${Math.max(12, Math.round(bar.pct))}%"></i></div>
    <p class="lead">Put 3 tiles back on the board and ${s.combo > 1 ? `keep your ×${Math.min(8, s.combo)} streak` : 'play on'}.</p>
    <div class="btn-stack">${cta}<button type="button" class="cta-btn ghost" data-act="giveUp">${daily ? 'End Daily' : 'End Stage'}</button></div>
  </div></div>`;
}

function renderGameOver(s: CgState, m: Extract<CgModal, { kind: 'gameover' }>): string {
  return `<div class="modal-backdrop"><div class="card">
    <div class="pill-tag neutral">${s.mode === 'daily' ? 'DAILY' : 'STAGE'} OVER</div>
    <div class="win-score">${s.score.toLocaleString()}</div>
    <div class="best-row">${ICON.crown}<span>${m.isNewBest ? 'NEW BEST' : 'BEST'} ${s.save.bestScore.toLocaleString()}</span></div>
    <p class="lead">${seasonText(s.spec.layoutName)} · ${s.save.stars} Boutique ★<br>Your score starts again. Your boosters stay.</p>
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
    <div class="sec-label">BOUTIQUE TABLE PALETTE</div>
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
  if (s.modal.kind === 'clear') return renderClearModal(s, s.modal);
  if (s.modal.kind === 'revive') return renderRevive(s, s.modal, canAd);
  if (s.modal.kind === 'gameover') return renderGameOver(s, s.modal);
  if (s.modal.kind === 'pause') return renderPause(s);
  return '';
}
