import { TRAY_MAX } from '../core/engine';
import type { BoosterId, Cubby, GameState, Modal, Stars } from '../core/types';

const svg = (d: string): string => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = {
  vol: svg('<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7"/>'),
  mute: svg('<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
  coin: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 10.5h5M9.5 13.5h5"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>'),
  play: svg('<polygon points="7,5 19,12 7,19" fill="currentColor" stroke="none"/>'),
  undo: svg('<path d="M9 14L4 9l5-5"/><path d="M20 20v-7a4 4 0 00-4-4H4"/>'),
  magnet: svg('<path d="M6 4v7a6 6 0 0012 0V4"/><path d="M6 8h3M15 8h3"/>'),
  shuffle: svg('<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>'),
  freeze: svg('<path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"/>'),
} as const;

const fmtClock = (sec: number): string =>
  `${Math.floor(Math.max(0, sec) / 60)}:${String(Math.floor(Math.max(0, sec)) % 60).padStart(2, '0')}`;

const starRow = (n: Stars): string =>
  [1, 2, 3].map((i) => `<span class="star${i <= n ? ' on' : ''}">★</span>`).join('');

const isGuideSlot = (guide: boolean, c: Cubby, slot: number, kind: string): boolean =>
  guide && c.id < 3 && slot === 1 && kind === 'latte';

function renderSlot(c: Cubby, slot: 0 | 1 | 2, guide: boolean): string {
  const it = c.layers[0]?.[slot];
  if (!it) return '<div class="slot empty"></div>';
  const hint = isGuideSlot(guide, c, slot, it.kind);
  const tag = hint ? '<span class="tap-tag">TAP!</span>' : '';
  return `<button class="slot item-btn${hint ? ' guide' : ''}" data-act="pick" data-cubby="${c.id}" data-slot="${slot}" aria-label="${it.kind}"${c.lock > 0 ? ' disabled' : ''}>${tag}<img src="./items/${it.kind}.webp" alt="${it.kind}" draggable="false" /></button>`;
}

function renderCubby(c: Cubby, guide: boolean): string {
  const back = c.layers[1];
  const backHtml = back
    ? `<div class="row-back">${back
        .map((it) =>
          it
            ? `<img class="peek-img" src="./items/${it.kind}.webp" alt="" draggable="false" />`
            : '<span class="sp"></span>',
        )
        .join('')}</div>`
    : '';
  const frontHtml = `<div class="row-front">${([0, 1, 2] as const).map((slot) => renderSlot(c, slot, guide)).join('')}</div>`;
  const ribbon =
    c.lock > 0
      ? `<div class="ribbon-lock"><span>${IC.lock} ${c.lock} ${c.lock === 1 ? 'Match' : 'Matches'}</span></div>`
      : '';
  const depth = c.layers.length > 1 ? `<i class="depth-badge">+${c.layers.length - 1}</i>` : '';
  return `<div class="cubby${c.lock > 0 ? ' locked' : ''}" data-cubby-box="${c.id}">${depth}${backHtml}${frontHtml}<div class="shelf-lip"></div>${ribbon}</div>`;
}

function renderTray(s: GameState): string {
  const danger = s.tray.length >= TRAY_MAX - 1;
  const cells = Array.from({ length: TRAY_MAX }, (_, i) => {
    const it = s.tray[i];
    return `<div class="tray-slot${it ? ' filled' : ''}" data-tray="${i}">${it ? `<img src="./items/${it.kind}.webp" alt="${it.kind}" draggable="false" />` : ''}</div>`;
  }).join('');
  return `<div class="tray-wrap${danger ? ' danger' : ''}">${danger ? '<div class="danger-pill">1 SLOT LEFT!</div>' : ''}<div class="tray-slots">${cells}</div></div>`;
}

function boosterBadge(n: number, canAd: boolean): string {
  if (n > 0) return `<b class="b-cnt">${n}</b>`;
  return canAd ? `<b class="b-ad">${IC.play} AD</b>` : '<b class="b-cnt">0</b>';
}

function renderBoosters(s: GameState, canAd: boolean): string {
  const list: readonly [BoosterId, string, string][] = [
    ['undo', 'Undo', IC.undo],
    ['magnet', 'Magnet', IC.magnet],
    ['shuffle', 'Shuffle', IC.shuffle],
    ['freeze', 'Freeze', IC.freeze],
  ];
  return `<div class="booster-bar">${list
    .map(([id, label, icon]) => {
      const n = s.save.charges[id];
      return `<button class="b-btn${n === 0 && canAd ? ' ad-ready' : ''}" data-act="booster" data-arg="${id}">${icon}<span>${label}</span>${boosterBadge(n, canAd)}</button>`;
    })
    .join('')}</div>`;
}

function renderRevive(m: Extract<Modal, { kind: 'revive' }>, canAd: boolean): string {
  const why = m.reason === 'time' ? 'TIME IS UP!' : 'TRAY FULL!';
  const desc =
    m.reason === 'time'
      ? 'Add +35 seconds and clear 3 tray slots to keep your streak!'
      : 'Clear 3 tray slots right back to the shelves and keep playing!';
  const adBtn = canAd
    ? `<button class="cta-btn gold" data-act="reviveAd">${IC.play} Watch Ad · Revive &amp; Keep Streak</button>`
    : '<button class="cta-btn gold" data-act="reviveFree">Free Revive (+3 Slots)</button>';
  return `<div class="modal-backdrop"><div class="card"><div class="pill-tag warn">${why}</div><h2>SO CLOSE!</h2><p class="lead">${desc}</p><div class="btn-stack">${adBtn}<button class="cta-btn ghost" data-act="restart">Restart Level</button></div></div></div>`;
}

function renderWin(s: GameState, m: Extract<Modal, { kind: 'win' }>, canAd: boolean): string {
  const dblBtn =
    canAd && !m.doubled
      ? `<button class="cta-btn gold" data-act="doubleAd">${IC.play} Watch Ad · Claim 2× (+${m.coins} Coins)</button>`
      : '';
  return `<div class="modal-backdrop"><div class="card"><div class="pill-tag win">LEVEL ${s.spec.level} CLEAR!</div><div class="stars-big">${starRow(m.stars)}</div><h2>${s.spec.name}</h2><div class="coin-award">${IC.coin} +${m.coins} Coins</div><div class="btn-stack">${dblBtn}<button class="cta-btn pink" data-act="nextLevel">Next Level ▸</button></div></div></div>`;
}

function renderModal(s: GameState, canAd: boolean): string {
  const m = s.modal;
  if (m.kind === 'none') return '';
  if (m.kind === 'title') {
    return `<div class="modal-backdrop"><div class="card hero-card"><div class="pill-tag">TRIPLE MATCH BOUTIQUE</div><h1>GLAM SORT!</h1><p class="lead">Tap <b>3 matching 3D items</b> to clear the boutique shelves and build fever combos!</p><div class="hero-preview"><img src="./items/latte.webp" alt=""/><img src="./items/perfume.webp" alt=""/><img src="./items/crown.webp" alt=""/></div><button class="cta-btn pink" data-act="start">${IC.play} PLAY LEVEL ${s.spec.level}</button><div class="hero-meta"><span>Level ${s.spec.level}: ${s.spec.name}</span><span>${IC.coin} ${s.save.coins} Coins</span></div></div></div>`;
  }
  if (m.kind === 'pause') {
    return `<div class="modal-backdrop"><div class="card"><h2>PAUSED</h2><p class="lead">Level ${s.spec.level} · ${s.spec.name}</p><div class="btn-stack"><button class="cta-btn pink" data-act="resume">Resume</button><button class="cta-btn ghost" data-act="restart">Restart Level</button><button class="cta-btn ghost" data-act="mute">${s.save.muted ? 'Unmute Sound' : 'Mute Sound'}</button></div></div></div>`;
  }
  return m.kind === 'revive' ? renderRevive(m, canAd) : renderWin(s, m, canAd);
}

function statusChip(s: GameState): string {
  if (s.combo >= 2) return `<div class="combo-chip">×${s.combo} ${s.combo >= 4 ? 'FEVER!' : 'COMBO'}</div>`;
  if (s.vip !== null)
    return `<div class="vip-chip"><img src="./items/${s.vip}.webp" alt="${s.vip}"/><span>VIP <b>3×</b></span></div>`;
  return '<div class="vip-chip tip"><span>Match <b>3</b> to Clear</span></div>';
}

function clockClass(frozen: boolean, timeLeft: number): string {
  if (frozen) return ' ice';
  return timeLeft <= 15 ? ' urgent' : '';
}

function clockBadge(s: GameState): string {
  const frozen = s.freezeLeft > 0;
  const txt = frozen ? `ICE ${Math.ceil(s.freezeLeft)}s` : fmtClock(s.timeLeft);
  return `<div class="stat-pill${clockClass(frozen, s.timeLeft)}" data-clock>${IC.clock}<span>${txt}</span></div>`;
}

export function patchClock(root: HTMLElement, s: GameState): void {
  const el = root.querySelector('[data-clock]');
  if (!(el instanceof HTMLElement)) return;
  const frozen = s.freezeLeft > 0;
  el.className = `stat-pill${clockClass(frozen, s.timeLeft)}`;
  const span = el.querySelector('span');
  if (span) span.textContent = frozen ? `ICE ${Math.ceil(s.freezeLeft)}s` : fmtClock(s.timeLeft);
}

export function renderApp(s: GameState, canAd: boolean): string {
  const guide = s.spec.level === 1 && s.cleared === 0 && s.modal.kind === 'none';
  const pct = Math.min(100, Math.round((s.cleared / Math.max(1, s.totalTriples)) * 100));
  return `<div class="shell${s.freezeLeft > 0 ? ' frozen' : ''}">
    <header class="hud-top">
      <div class="lv-pill"><b>LV ${s.spec.level}</b><span>${s.spec.name}</span></div>
      <div class="stat-group">${clockBadge(s)}<div class="stat-pill coins">${IC.coin}<span>${s.save.coins}</span></div></div>
      <div class="hud-acts">
        <button class="round-btn" data-act="mute" aria-label="Mute">${s.save.muted ? IC.mute : IC.vol}</button>
        <button class="round-btn" data-act="pause" aria-label="Pause">${IC.pause}</button>
      </div>
    </header>
    <div class="sub-strip">
      ${statusChip(s)}
      <div class="prog-wrap" aria-label="Progress"><div class="prog-bar" style="width:${pct}%"></div><span>${s.cleared}/${s.totalTriples}</span></div>
    </div>
    <main class="cabinet cols-${s.spec.cols}">${s.cubbies.map((c) => renderCubby(c, guide)).join('')}</main>
    <footer class="dock">${renderTray(s)}${renderBoosters(s, canAd)}</footer>
    ${renderModal(s, canAd)}
  </div>`;
}
