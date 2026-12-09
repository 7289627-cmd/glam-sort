import { CHARGE_MAX, COMBO_WINDOW, TRAY_MAX } from '../core/engine';
import type { BoosterId, Cubby, GameState, ItemKind, Modal, SlotItem, Stars } from '../core/types';

const svg = (d: string): string => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = {
  vol: svg('<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7"/>'),
  mute: svg('<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
  play: svg('<polygon points="7,5 19,12 7,19" fill="currentColor" stroke="none"/>'),
} as const;

const icon3d = (name: string, cls = 'ic3d'): string =>
  `<img class="${cls}" src="./ui/${name}.webp" alt="" draggable="false" />`;

function pairKindsOf(s: GameState): ReadonlySet<ItemKind> {
  const counts = new Map<ItemKind, number>();
  for (const t of s.tray) counts.set(t.kind, (counts.get(t.kind) ?? 0) + 1);
  const out = new Set<ItemKind>();
  for (const [k, n] of counts) if (n === 2) out.add(k);
  return out;
}

function firstDupKind(kinds: readonly ItemKind[]): ItemKind | null {
  const seen = new Set<ItemKind>();
  for (const k of kinds) {
    if (seen.has(k)) return k;
    seen.add(k);
  }
  return kinds[0] ?? null;
}

function idleHintKind(s: GameState, guide: boolean): ItemKind | null {
  if (guide || s.idleSec < 4 || s.modal.kind !== 'none') return null;
  const frontKinds = s.cubbies.flatMap((c) =>
    [...(c.layers[0] ?? [])].filter((x): x is SlotItem => x !== null).map((x) => x.kind),
  );
  const frontSet = new Set(frontKinds);
  const inTray = s.tray.find((t) => frontSet.has(t.kind));
  return inTray ? inTray.kind : firstDupKind(frontKinds);
}

type SlotCtx = Readonly<{ guide: boolean; pairs: ReadonlySet<ItemKind>; idle: ItemKind | null }>;

function slotAccent(c: Cubby, slot: 0 | 1 | 2, kind: ItemKind, x: SlotCtx): readonly [string, string] {
  if (x.guide && c.id < 3 && slot === 1 && kind === 'latte') return [' guide', '<span class="tap-tag">TAP!</span>'];
  if (x.pairs.has(kind)) return [' pair-glow', ''];
  return [x.idle === kind ? ' idle-hint' : '', ''];
}

function renderSlot(c: Cubby, slot: 0 | 1 | 2, x: SlotCtx): string {
  const it = c.layers[0]?.[slot];
  if (!it) return '<div class="slot empty"></div>';
  const [accent, tag] = slotAccent(c, slot, it.kind, x);
  const delay = ((c.id * 3 + slot) * 0.37).toFixed(2);
  return `<button class="slot item-btn${accent}" style="--d:${delay}s" data-act="pick" data-cubby="${c.id}" data-slot="${slot}" aria-label="${it.kind}">${tag}<img src="./items/${it.kind}.webp" alt="${it.kind}" draggable="false" /></button>`;
}

function renderCubby(c: Cubby, x: SlotCtx): string {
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
  const frontHtml = `<div class="row-front">${([0, 1, 2] as const).map((slot) => renderSlot(c, slot, x)).join('')}</div>`;
  const depth = c.layers.length > 1 ? `<i class="depth-badge">+${c.layers.length - 1}</i>` : '';
  return `<div class="cubby" data-cubby-box="${c.id}">${depth}${backHtml}${frontHtml}<div class="shelf-lip"></div></div>`;
}

function renderTray(s: GameState, pairs: ReadonlySet<ItemKind>): string {
  const danger = s.tray.length >= TRAY_MAX - 1;
  const cells = Array.from({ length: TRAY_MAX }, (_, i) => {
    const it = s.tray[i];
    const cls = `tray-slot${it ? ' filled' : ''}${it && pairs.has(it.kind) ? ' pair-ready' : ''}`;
    return `<div class="${cls}" data-tray="${i}">${it ? `<img src="./items/${it.kind}.webp" alt="${it.kind}" draggable="false" />` : ''}</div>`;
  }).join('');
  return `<div class="tray-wrap${danger ? ' danger' : ''}">${danger ? '<div class="danger-pill">1 SLOT LEFT!</div>' : ''}<div class="tray-slots">${cells}</div></div>`;
}

function boosterBadge(n: number, canAd: boolean): string {
  if (n > 0) return `<b class="b-cnt">${n}</b>`;
  return canAd ? `<b class="b-ad">${IC.play} AD</b>` : '<b class="b-cnt">0</b>';
}

function renderBoosters(s: GameState, canAd: boolean): string {
  const list: readonly [BoosterId, string, string][] = [
    ['undo', 'Undo', 'sky'],
    ['magnet', 'Magnet', 'pink'],
    ['shuffle', 'Shuffle', 'mint'],
  ];
  return `<div class="booster-bar">${list
    .map(([id, label, tone]) => {
      const n = s.save.charges[id];
      return `<button class="b-btn ${tone}${n === 0 && canAd ? ' ad-ready' : ''}" data-act="booster" data-arg="${id}">${icon3d(id, 'b-ico')}<span>${label}</span>${boosterBadge(n, canAd)}</button>`;
    })
    .join('')}</div>`;
}

const starRow = (n: Stars): string =>
  [1, 2, 3].map((i) => `<img class="star3d${i <= n ? ' on' : ''}" src="./ui/star.webp" alt="" />`).join('');

function renderRevive(canAd: boolean): string {
  const adBtn = canAd
    ? `<button class="cta-btn gold" data-act="reviveAd">${IC.play} Watch Ad · Clear 3 Slots</button>`
    : '<button class="cta-btn gold" data-act="reviveFree">Free Revive (+3 Slots)</button>';
  return `<div class="modal-backdrop"><div class="card"><div class="pill-tag warn">DOCK FULL!</div><h2>KEEP BLASTING!</h2><p class="lead">Return 3 items to the shelves and keep your score streak alive!</p><div class="btn-stack">${adBtn}<button class="cta-btn ghost" data-act="restart">Restart Stage</button></div></div></div>`;
}

function renderWin(s: GameState, m: Extract<Modal, { kind: 'win' }>, canAd: boolean): string {
  const dblBtn =
    canAd && !m.doubled
      ? `<button class="cta-btn gold" data-act="doubleAd">${IC.play} Watch Ad · Claim 2× (+${m.coins})</button>`
      : '';
  const bestTag = m.isBest ? '<div class="best-badge">NEW BEST SCORE!</div>' : '';
  return `<div class="modal-backdrop"><div class="card"><div class="pill-tag win">STAGE ${s.spec.level} CLEAR!</div><div class="stars-big">${starRow(m.stars)}</div>${bestTag}<div class="win-score">${s.score.toLocaleString()}</div><div class="coin-award">${icon3d('coin')} +${m.coins} Coins</div><div class="btn-stack">${dblBtn}<button class="cta-btn pink" data-act="nextLevel">Next Stage ▸</button></div></div></div>`;
}

function renderModal(s: GameState, canAd: boolean): string {
  const m = s.modal;
  if (m.kind === 'none') return '';
  if (m.kind === 'title') {
    return `<div class="modal-backdrop"><div class="card hero-card"><h1 class="sr-only">GLAM SORT!</h1><img class="hero-logo" src="./ui/logo.webp" alt="GLAM SORT!" draggable="false"/><p class="lead">Tap <b>3 glowing 3D items</b> to blast shelves, chain streaks &amp; chase your Best Score!</p><div class="hero-preview"><img src="./items/latte.webp" alt=""/><img src="./items/perfume.webp" alt=""/><img src="./items/crown.webp" alt=""/></div><button class="cta-btn pink" data-act="start">${IC.play} PLAY STAGE ${s.spec.level}</button><div class="hero-meta"><span>${icon3d('star')} Best ${s.save.bestScore.toLocaleString()}</span><span>${icon3d('coin')} ${s.save.coins}</span></div></div></div>`;
  }
  if (m.kind === 'pause') {
    return `<div class="modal-backdrop"><div class="card"><h2>PAUSED</h2><p class="lead">Stage ${s.spec.level} · Wave ${s.wave}/3 · Score ${s.score.toLocaleString()}</p><div class="btn-stack"><button class="cta-btn pink" data-act="resume">Resume</button><button class="cta-btn ghost" data-act="restart">Restart Stage</button><button class="cta-btn ghost" data-act="mute">${s.save.muted ? 'Unmute Sound' : 'Mute Sound'}</button></div></div></div>`;
  }
  return m.kind === 'revive' ? renderRevive(canAd) : renderWin(s, m, canAd);
}

export function patchLiveHud(root: HTMLElement, s: GameState, shownScore: number): void {
  const sc = root.querySelector('[data-score]');
  if (sc) sc.textContent = Math.round(shownScore).toLocaleString();
  const fuse = root.querySelector('[data-fuse]');
  if (fuse instanceof HTMLElement) {
    const pct = s.combo >= 2 ? Math.max(0, Math.min(100, (s.comboLeft / COMBO_WINDOW) * 100)) : 0;
    fuse.style.width = `${pct}%`;
  }
}

function renderStreakStrip(s: GameState, hot: boolean): string {
  const left =
    s.combo >= 2
      ? `<div class="combo-chip${hot ? ' hot' : ''}">${icon3d('fire')}<span>COMBO ×${s.combo}</span><i class="fuse"><b data-fuse style="width:${Math.round((s.comboLeft / COMBO_WINDOW) * 100)}%"></b></i></div>`
      : `<div class="lv-chip">STAGE ${s.spec.level} · ${s.wave}/3</div>`;
  const pips = Array.from({ length: CHARGE_MAX }, (_, i) => `<i class="pip${i < s.charge ? ' on' : ''}"></i>`).join('');
  return `<div class="sub-strip">${left}<div class="charge-wrap" title="Fill for Free Magnet">${icon3d('magnet', 'ch-ico')}<div class="pips">${pips}</div><span class="wave-cnt">${s.cleared}/${s.totalTriples}</span></div></div>`;
}

export function renderApp(s: GameState, canAd: boolean, shownScore: number): string {
  const guide = s.spec.level === 1 && s.wave === 1 && s.cleared === 0 && s.modal.kind === 'none';
  const hot = s.combo >= 3;
  const pairs = pairKindsOf(s);
  const slotCtx: SlotCtx = { guide, pairs, idle: idleHintKind(s, guide) };
  return `<div class="shell${hot ? ' fever' : ''}">
    <header class="hud-top">
      <div class="stat-pill best">${icon3d('star')}<span>${Math.max(s.save.bestScore, s.score).toLocaleString()}</span></div>
      <div class="score-hero"><b data-score>${Math.round(shownScore).toLocaleString()}</b></div>
      <div class="hud-right">
        <div class="stat-pill coins" data-coins>${icon3d('coin')}<span>${s.save.coins}</span></div>
        <button class="round-btn" data-act="mute" aria-label="Mute">${s.save.muted ? IC.mute : IC.vol}</button>
        <button class="round-btn" data-act="pause" aria-label="Pause">${IC.pause}</button>
      </div>
    </header>
    ${renderStreakStrip(s, hot)}
    <main class="cabinet cols-${s.spec.cols}">${s.cubbies.map((c) => renderCubby(c, slotCtx)).join('')}</main>
    <footer class="dock">${renderTray(s, pairs)}${renderBoosters(s, canAd)}</footer>
    ${renderModal(s, canAd)}
  </div>`;
}
