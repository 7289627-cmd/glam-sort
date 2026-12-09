import { BOOSTER_PRICE, canClaimDaily, DAILY_GIFTS, THEMES } from '../core/meta';
import type { BoosterId, GameState, Modal, Stars } from '../core/types';

const icon3d = (name: string, cls = 'ic3d'): string =>
  `<img class="${cls}" src="./ui/${name}.webp" alt="" draggable="false" />`;

const starRow = (n: Stars): string =>
  [1, 2, 3].map((i) => `<img class="star3d${i <= n ? ' on' : ''}" src="./ui/star.webp" alt="" />`).join('');

function themeLabel(active: boolean, owned: boolean, price: number): string {
  if (active) return 'EQUIPPED';
  return owned ? 'USE' : `${price}`;
}

function renderShop(s: GameState): string {
  const themesHtml = THEMES.map((t) => {
    const owned = s.save.unlockedThemes.includes(t.id);
    const active = s.save.theme === t.id;
    const label = themeLabel(active, owned, t.price);
    const locked = !owned && s.save.coins < t.price;
    return `<button class="theme-tile${active ? ' active' : ''}" data-act="selectTheme" data-arg="${t.id}"${locked ? ' disabled' : ''}>
      <i class="swatch" style="background:${t.swatch}"></i>
      <b>${t.name}</b>
      <span class="t-price">${owned ? label : `${icon3d('coin', 'ch-mini')} ${label}`}</span>
    </button>`;
  }).join('');
  const boosters: readonly [BoosterId, string][] = [
    ['undo', 'Undo'],
    ['magnet', 'Magnet'],
    ['shuffle', 'Shuffle'],
  ];
  const boostHtml = boosters
    .map(([id, name]) => {
      const cost = BOOSTER_PRICE[id];
      const dis = s.save.coins < cost ? ' disabled' : '';
      return `<button class="shop-boost" data-act="buyBooster" data-arg="${id}"${dis}>
        ${icon3d(id, 'sb-ico')}<b>${name} (${s.save.charges[id]})</b>
        <span class="t-price">${icon3d('coin', 'ch-mini')} ${cost}</span>
      </button>`;
    })
    .join('');
  return `<div class="modal-backdrop"><div class="card wide-card">
    <div class="modal-head"><h2>BOUTIQUE SHOP</h2><div class="stat-pill coins">${icon3d('coin')}<span>${s.save.coins}</span></div></div>
    <div class="shop-sec">Board Themes</div>
    <div class="theme-grid">${themesHtml}</div>
    <div class="shop-sec">Power-Up Refills</div>
    <div class="boost-grid">${boostHtml}</div>
    <button class="cta-btn ghost" data-act="openMap">Back to Path</button>
  </div></div>`;
}

function renderDaily(s: GameState, canAd: boolean, playIcon: string): string {
  const claimable = canClaimDaily(s.save, s.today);
  const doneChal = s.save.lastChallengeDate === s.today;
  const cells = DAILY_GIFTS.map((g) => {
    const past = g.day < s.save.dailyDay;
    const cur = g.day === s.save.dailyDay;
    const cls = `day-cell${past ? ' past' : ''}${cur && claimable ? ' ready' : ''}`;
    return `<div class="${cls}"><span>D${g.day}</span>${icon3d(g.booster ?? 'coin', 'd-ico')}<b>${g.label}</b></div>`;
  }).join('');
  const claimBtns = claimable
    ? `<button class="cta-btn pink" data-act="claimDaily">Claim Day ${s.save.dailyDay} Gift</button>${canAd ? `<button class="cta-btn gold" data-act="claimDailyAd">${playIcon} Watch Ad · 2× Daily Gift</button>` : ''}`
    : '<div class="pill-tag win">TODAY&apos;S GIFT CLAIMED!</div>';
  return `<div class="modal-backdrop"><div class="card wide-card">
    <h2>DAILY REWARDS</h2>
    <div class="day-grid">${cells}</div>
    <div class="btn-stack">
      ${claimBtns}
      <button class="cta-btn ${doneChal ? 'ghost' : 'gold'}" data-act="playDaily">${playIcon} ${doneChal ? 'Replay Daily 4×4' : 'Play Daily 4×4 (+150 Coins)'}</button>
      <button class="cta-btn ghost" data-act="openMap">Back to Path</button>
    </div>
  </div></div>`;
}

function renderChest(m: Extract<Modal, { kind: 'chest' }>, canAd: boolean, playIcon: string): string {
  const dblBtn =
    canAd && !m.doubled
      ? `<button class="cta-btn gold" data-act="doubleChestAd">${playIcon} Watch Ad · Double Chest!</button>`
      : '';
  return `<div class="modal-backdrop"><div class="card">
    <div class="pill-tag win">9-STAR TREASURE CHEST!</div>
    <div class="hero-preview">${icon3d('star')}${icon3d(m.booster)}${icon3d('coin')}</div>
    <h2>+${m.coins} Coins &amp; +${m.doubled ? 2 : 1} ${m.booster.toUpperCase()}!</h2>
    <div class="btn-stack">${dblBtn}<button class="cta-btn pink" data-act="openMap">Awesome!</button></div>
  </div></div>`;
}

function renderRevive(s: GameState, canAd: boolean, playIcon: string): string {
  const streakWarn =
    s.save.winStreak > 0 ? `<div class="best-badge">SAVE YOUR ${s.save.winStreak}-WIN STREAK!</div>` : '';
  const adBtn = canAd
    ? `<button class="cta-btn gold" data-act="reviveAd">${playIcon} Watch Ad · Clear 3 Slots</button>`
    : '<button class="cta-btn gold" data-act="reviveFree">Free Revive (+3 Slots)</button>';
  return `<div class="modal-backdrop"><div class="card"><div class="pill-tag warn">DOCK FULL!</div>${streakWarn}<h2>KEEP BLASTING!</h2><p class="lead">Return 3 items to the board and keep your streak alive!</p><div class="btn-stack">${adBtn}<button class="cta-btn ghost" data-act="restart">Give Up &amp; Restart</button></div></div></div>`;
}

function renderWin(s: GameState, m: Extract<Modal, { kind: 'win' }>, canAd: boolean, playIcon: string): string {
  const dblBtn =
    canAd && !m.doubled
      ? `<button class="cta-btn gold" data-act="doubleAd">${playIcon} Watch Ad · Claim 2× (+${m.coins})</button>`
      : '';
  const chestTag = m.chestBonus ? '<div class="best-badge">MILESTONE BONUS +1 MAGNET!</div>' : '';
  const bestTag = m.isBest ? '<div class="best-badge">NEW BEST SCORE!</div>' : '';
  const title = m.dailyWin ? 'DAILY 4×4 CLEAR!' : `STAGE ${s.spec.level} CLEAR!`;
  return `<div class="modal-backdrop"><div class="card"><div class="pill-tag win">${title}</div><div class="stars-big">${starRow(m.stars)}</div>${chestTag}${bestTag}<div class="win-score">${s.score.toLocaleString()}</div><div class="coin-award">${icon3d('coin')} +${m.coins} Coins</div><div class="btn-stack">${dblBtn}<button class="cta-btn pink" data-act="nextLevel">${m.dailyWin ? 'Back to Campaign ▸' : 'Next Stage ▸'}</button><button class="cta-btn ghost" data-act="openMap">View Path Map</button></div></div></div>`;
}

function renderPause(s: GameState): string {
  const subtitle = s.dailyMode ? 'Daily 4×4 Remix' : `Stage ${s.spec.level}: ${s.spec.name} · Wave ${s.wave}/3`;
  const muteLabel = s.save.muted ? 'Unmute Sound' : 'Mute Sound';
  return `<div class="modal-backdrop"><div class="card"><h2>PAUSED</h2><p class="lead">${subtitle}</p><div class="btn-stack"><button class="cta-btn pink" data-act="resume">Resume</button><button class="cta-btn ghost" data-act="openMap">Stage Path Map</button><button class="cta-btn ghost" data-act="restart">Restart</button><button class="cta-btn ghost" data-act="mute">${muteLabel}</button></div></div></div>`;
}

type ModalRenderer = (s: GameState, canAd: boolean, playIcon: string) => string;

const MODAL_RENDERERS: Readonly<Record<Modal['kind'], ModalRenderer>> = {
  shop: (s) => renderShop(s),
  daily: (s, canAd, playIcon) => renderDaily(s, canAd, playIcon),
  chest: (s, canAd, playIcon) => (s.modal.kind === 'chest' ? renderChest(s.modal, canAd, playIcon) : ''),
  revive: (s, canAd, playIcon) => renderRevive(s, canAd, playIcon),
  win: (s, canAd, playIcon) => (s.modal.kind === 'win' ? renderWin(s, s.modal, canAd, playIcon) : ''),
  pause: (s) => renderPause(s),
  map: () => '',
  none: () => '',
};

export const renderOverlayModal = (s: GameState, canAd: boolean, playIcon: string): string =>
  MODAL_RENDERERS[s.modal.kind](s, canAd, playIcon);
