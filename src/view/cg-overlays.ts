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
import type { CgModal, CgState } from '../core/cg-types';
import { runBarProgress, THEMES } from '../core/meta';
import { ICON } from './icons';

function starIcons(n: number): string {
  return [1, 2, 3].map((i) => `<span class="cg-st${i <= n ? ' lit' : ''}">${ICON.star}</span>`).join('');
}

function renderStationCard(s: CgState, st: (typeof BOUTIQUE_STATIONS)[number]): string {
  const lv = s.save.boutique[st.id];
  const cost = nextUpgradeCost(st, lv);
  const canBuy = cost !== null && s.save.stars >= cost;
  const reward = nextUpgradeReward(st, lv);
  const tierLbl = lv === 0 ? 'Unbuilt' : (st.tiers[lv - 1] ?? st.tiers[2]);
  const cta =
    cost === null
      ? '<span class="st-max">MAXED ★</span>'
      : `<span class="st-cost${canBuy ? ' ready' : ''}">${ICON.star}${cost} · +1 ${reward.toUpperCase()}</span>`;
  return `<button type="button" class="cg-station lv-${lv}${canBuy ? ' can-buy' : ''}" data-act="upgradeStation" data-arg="${st.id}" data-station="${st.id}" style="left:${st.xPct}%;top:${st.yPct}%"${canBuy ? '' : ' disabled'}>
    <span class="st-aura"></span>
    <span class="st-pedestal"><img src="./items/${st.item}.webp" alt="${st.name}" draggable="false" /></span>
    <span class="st-info"><b>${st.name}</b><i>${tierLbl}</i><span class="st-stars">${starIcons(lv)}</span>${cta}</span>
  </button>`;
}

export function renderBoutiqueRoom(s: CgState): string {
  const done = totalBoutiqueUpgrades(s.save.boutique);
  const pct = Math.round((done / MAX_BOUTIQUE_UPGRADES) * 100);
  const hotspots = BOUTIQUE_STATIONS.map((st) => renderStationCard(s, st)).join('');
  return `<section class="cg-boutique-view" aria-label="Parisian Boutique Makeover">
    <div class="cg-room-head">
      <div class="cg-room-title"><h2>PARISIAN BOUTIQUE MAKEOVER</h2><p>Spend ★ earned from clearing stages to renovate your luxury salon & unlock boosters + table palettes!</p></div>
      <div class="cg-room-prog"><span>${done} / ${MAX_BOUTIQUE_UPGRADES} Upgrades</span><div class="cg-prog-track"><i style="width:${pct}%"></i></div></div>
    </div>
    <div class="cg-room-canvas">${hotspots}</div>
  </section>`;
}

export function renderStagesMap(s: CgState): string {
  const dailyDone = s.save.dailyDoneDay === s.today;
  const tour = Math.floor((s.save.unlockedStage - 1) / CG_LAYOUTS.length) + 1;
  const progress =
    tour > 1
      ? `<button class="cg-stage-card current" data-act="startStage" data-arg="${s.save.unlockedStage}">TOUR ${tour} · CONTINUE STAGE ${s.save.unlockedStage}</button>`
      : '';
  const cards = CG_LAYOUTS.map((lay, i) => {
    const num = i + 1;
    const unlocked = num <= s.save.unlockedStage;
    const active = s.mode === 'journey' && s.spec.wave === num;
    const earned = s.save.stageStars[String(num)] ?? 0;
    return `<button type="button" class="cg-stage-card${unlocked ? ' open' : ' locked'}${active ? ' current' : ''}" data-act="startStage" data-arg="${num}"${unlocked ? '' : ' disabled'}>
      <span class="sc-num">${unlocked ? `STAGE ${num}` : `${ICON.lock} STAGE ${num}`}</span>
      <b class="sc-name">${lay.name}</b>
      <span class="sc-meta">${lay.slots.length} Tiles</span>
      <span class="sc-stars">${starIcons(earned)}</span>
    </button>`;
  }).join('');
  return `<section class="cg-map-view" aria-label="Parisian Journey Map">
    <div class="cg-daily-banner">
      <div><span class="cg-tag-gold">DAILY CHALLENGE · ${s.today}</span><h3>DAILY ROYAL PRISM (48 TILES)</h3><p>Fresh global board every 24h · Win +5 Bonus ★ & +1 Free Magnet · Streak: ${s.save.dailyStreak}d</p></div>
      <button type="button" class="cta-btn green cg-daily-go" data-act="startDaily">${ICON.play} ${dailyDone ? 'REPLAY DAILY' : 'PLAY DAILY (+5★)'}</button>
    </div>
    ${progress}<div class="cg-stage-grid">${cards}</div>
  </section>`;
}

function renderClearModal(s: CgState, m: Extract<CgModal, { kind: 'clear' }>): string {
  const canShop = affordableUpgradeCount(s.save.stars, s.save.boutique) > 0;
  const bonus = m.bonusStars > 0 ? `<span class="cg-bonus-pill">+${m.bonusStars}★ DAILY BONUS + 1 MAGNET!</span>` : '';
  const shopBtn = canShop
    ? `<button type="button" class="cta-btn cg-gold-btn" data-act="switchTab" data-arg="boutique">${ICON.star} RENOVATE BOUTIQUE (${s.save.stars}★)</button>`
    : '';
  return `<div class="modal-backdrop"><div class="card cg-clear-card">
    <div class="pill-tag best">${m.isDaily ? 'DAILY COMPLETE!' : `STAGE ${m.stage} CLEAR!`}</div>
    <div class="cg-clear-stars">${starIcons(m.stars)}</div>
    <h2>${m.layoutName}</h2>
    <div class="win-score">+${m.pts.toLocaleString()}</div>
    <p class="lead">Earned +${m.stars + m.bonusStars}★ · Star Bank: ${s.save.stars}★</p>
    ${bonus}
    <div class="btn-stack">
      <button type="button" class="cta-btn green pulse-cta" data-act="nextStage">${ICON.play} ${m.isDaily ? 'CONTINUE JOURNEY' : `NEXT: STAGE ${m.stage + 1}`}</button>
      ${shopBtn}
    </div>
  </div></div>`;
}

function renderRevive(s: CgState, m: Extract<CgModal, { kind: 'revive' }>, canAd: boolean): string {
  const bar = runBarProgress(s.score, s.tierIndex, s.runBestStart);
  const headline = m.beatingBest ? 'NEW RECORD IN PROGRESS!' : `KEEP STAGE ${s.spec.wave} ALIVE!`;
  const cta = canAd
    ? `<button type="button" class="cta-btn green pulse-cta" data-act="reviveAd">${ICON.adPlay} WATCH AD · CLEAR 3 SLOTS</button>`
    : `<button type="button" class="cta-btn green pulse-cta" data-act="reviveFree">${ICON.play} CONTINUE · CLEAR 3 SLOTS</button>`;
  return `<div class="modal-backdrop"><div class="card">
    <div class="pill-tag warn">TRAY FULL</div>
    <h2>${headline}</h2>
    <div class="revive-stat"><b>${s.score.toLocaleString()}</b><span>${s.spec.layoutName}</span></div>
    <div class="mini-meter"><i style="width:${Math.max(12, Math.round(bar.pct))}%"></i></div>
    <p class="lead">Return 3 tiles to the stack and keep your Fever streak alive.</p>
    <div class="btn-stack">${cta}<button type="button" class="cta-btn ghost" data-act="giveUp">End Stage</button></div>
  </div></div>`;
}

function renderGameOver(s: CgState, m: Extract<CgModal, { kind: 'gameover' }>): string {
  return `<div class="modal-backdrop"><div class="card">
    <div class="pill-tag ${m.isNewBest ? 'best' : 'neutral'}">${m.isNewBest ? 'NEW BEST SCORE!' : 'STAGE OVER'}</div>
    <div class="win-score">${s.score.toLocaleString()}</div>
    <div class="best-row">${ICON.crown}<span>BEST ${s.save.bestScore.toLocaleString()}</span></div>
    <p class="lead">${s.spec.layoutName} · ${s.save.stars} Boutique ★</p>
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

function renderPause(s: CgState): string {
  const themes = THEMES.map((t) => {
    const unlocked = cgThemeUnlocked(s.save.boutique, t.id);
    const active = s.save.theme === t.id;
    const status = themeStatus(active, unlocked);
    return `<button type="button" class="theme-tile${active ? ' active' : ''}" data-act="selectTheme" data-arg="${t.id}"${unlocked ? '' : ' disabled'}>
      <i class="swatch" style="background:${t.swatch}"></i><b>${t.name}</b><span class="t-meta">${status}</span>
    </button>`;
  }).join('');
  return `<div class="modal-backdrop"><div class="card wide-card">
    <h2>STUDIO SETTINGS</h2>
    <p class="lead">${s.spec.layoutName} · Keys: Z Undo · M Magnet · S Shuffle · Esc Settings</p>
    <div class="sec-label">BOUTIQUE TABLE PALETTE</div>
    <div class="theme-grid">${themes}</div>
    <div class="btn-stack">
      <button type="button" class="cta-btn green" data-act="resume">${ICON.play} RESUME</button>
      <div class="btn-row">
        <button type="button" class="cta-btn ghost" data-act="mute">${s.save.muted ? ICON.mute : ICON.vol} ${s.save.muted ? 'Sound: OFF' : 'Sound: ON'}</button>
        <button type="button" class="cta-btn ghost" data-act="restart">${ICON.restart} Restart Stage</button>
      </div>
    </div>
  </div></div>`;
}

export function renderCgModal(s: CgState, canAd: boolean): string {
  if (s.modal.kind === 'clear') return renderClearModal(s, s.modal);
  if (s.modal.kind === 'revive') return renderRevive(s, s.modal, canAd);
  if (s.modal.kind === 'gameover') return renderGameOver(s, s.modal);
  if (s.modal.kind === 'pause') return renderPause(s);
  return '';
}
