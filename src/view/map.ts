import { levelSpec } from '../core/levels';
import { canClaimDaily, STAR_CHEST_STEP, starChestProgress, starChestReady } from '../core/meta';
import type { GameState, LevelSpec, Stars } from '../core/types';

const X_SWING = [38, 63, 36, 64, 40, 62] as const;

function miniStars(n: Stars | undefined): string {
  if (n === undefined) return '';
  return `<span class="m-stars">${[1, 2, 3].map((i) => `<i class="ms${i <= n ? ' on' : ''}">★</i>`).join('')}</span>`;
}

function buildCurvePath(pts: readonly (readonly [number, number])[]): string {
  const first = pts[0];
  if (!first) return '';
  let d = `M ${first[0]} ${first[1]}`;
  for (let i = 1; i < pts.length; i += 1) {
    const prev = pts[i - 1];
    const cur = pts[i];
    if (!prev || !cur) continue;
    const midY = (prev[1] + cur[1]) / 2;
    d += ` C ${prev[0]} ${midY}, ${cur[0]} ${midY}, ${cur[0]} ${cur[1]}`;
  }
  return d;
}

function nodeClass(lv: number, cur: number): string {
  if (lv === cur) return ' current';
  return lv < cur ? ' done' : ' locked';
}

function nodeExtras(lv: number, cur: number, spec: LevelSpec, onRight: boolean): string {
  const crown = lv === cur ? '<img class="pin-crown" src="./items/crown.webp" alt="" />' : '';
  const bonus =
    spec.chest === true && lv >= cur
      ? '<span class="chest-tag"><img class="ch-mini" src="./ui/coin.webp" alt="" />BONUS</span>'
      : '';
  const side = onRight ? ' left' : '';
  const preview =
    lv > cur && spec.unlockItem !== undefined
      ? `<span class="unlock-pip${side}" title="Unlocks ${spec.unlockItem}"><img src="./items/${spec.unlockItem}.webp" alt="" /></span>`
      : '';
  return `${crown}${bonus}${preview}`;
}

function renderNode(
  lv: number,
  cur: number,
  stars: Readonly<Record<string, Stars>>,
  pos: readonly [number, number],
): string {
  const spec = levelSpec(lv, 1);
  const cls = nodeClass(lv, cur);
  const disabled = lv > cur ? ' disabled' : '';
  return `<button class="m-node${cls}" style="left:${pos[0]}%;top:${pos[1]}px" data-act="playStage" data-level="${lv}"${disabled}>
    ${nodeExtras(lv, cur, spec, pos[0] > 52)}
    <span class="m-disc">${lv}</span>
    <span class="m-name">${spec.name}</span>
    ${miniStars(stars[String(lv)])}
  </button>`;
}

function renderTopBar(s: GameState, muteIcon: string): string {
  const streak =
    s.save.winStreak > 0
      ? `<div class="streak-pill"><img class="ic3d" src="./ui/fire.webp" alt="" /><span>${s.save.winStreak} WIN</span></div>`
      : '';
  return `<header class="saga-top">
    <img class="saga-logo" src="./ui/logo.webp" alt="GLAM SORT!" draggable="false" />
    <div class="saga-stats">
      ${streak}
      <div class="stat-pill coins"><img class="ic3d" src="./ui/coin.webp" alt="" /><span>${s.save.coins}</span></div>
      <button class="round-btn" data-act="mute" aria-label="Mute">${muteIcon}</button>
    </div>
  </header>`;
}

function renderBottomDock(s: GameState, playIcon: string): string {
  const cur = s.save.level;
  const curSpec = levelSpec(cur, 1);
  const ready = starChestReady(s.save);
  const prog = starChestProgress(s.save);
  const dailyDot = canClaimDaily(s.save, s.today) ? '<i class="notif-dot"></i>' : '';
  const chestDot = ready ? '<i class="notif-dot gold"></i>' : '';
  return `<footer class="saga-dock">
    <div class="meta-row">
      <button class="meta-btn chest${ready ? ' ready' : ''}" data-act="openStarChest">${chestDot}<img class="ic3d" src="./ui/star.webp" alt="" /><span>${prog}/${STAR_CHEST_STEP} Chest</span></button>
      <button class="meta-btn shop" data-act="openShop"><img class="ic3d" src="./ui/coin.webp" alt="" /><span>Shop</span></button>
      <button class="meta-btn daily" data-act="openDaily">${dailyDot}<img class="ic3d" src="./ui/fire.webp" alt="" /><span>Daily</span></button>
    </div>
    <button class="cta-btn pink" data-act="start">${playIcon} PLAY STAGE ${cur} · ${curSpec.name}</button>
  </footer>`;
}

export function renderSagaMap(s: GameState, playIcon: string, muteIcon: string): string {
  const cur = s.save.level;
  const count = Math.max(12, cur + 3);
  const stepY = 104;
  const topPad = 88;
  const totalH = topPad + count * stepY + 70;
  const levels = Array.from({ length: count }, (_, i) => i + 1);
  const pts = levels.map((lv): readonly [number, number] => [
    X_SWING[(lv - 1) % X_SWING.length] ?? 50,
    totalH - 96 - (lv - 1) * stepY,
  ]);
  const svgPts = pts.map(([px, py]): readonly [number, number] => [px * 4, py]);
  const fullRoad = buildCurvePath(svgPts);
  const litRoad = buildCurvePath(svgPts.slice(0, Math.min(cur, svgPts.length)));
  const nodes = levels.map((lv, i) => renderNode(lv, cur, s.save.stars, pts[i] ?? [50, 100])).join('');
  return `<div class="saga-screen">
    <h1 class="sr-only">GLAM SORT!</h1>
    ${renderTopBar(s, muteIcon)}
    <div class="saga-scroll" data-saga-scroll>
      <div class="saga-world" style="height:${totalH}px">
        <div class="saga-bg-stack" aria-hidden="true">
          <img src="./ui/saga-bg.webp" alt="" draggable="false" />
          <img src="./ui/saga-bg.webp" alt="" draggable="false" />
        </div>
        <svg class="saga-svg" viewBox="0 0 400 ${totalH}" preserveAspectRatio="none" aria-hidden="true">
          <path class="road-shadow" d="${fullRoad}" />
          <path class="road-locked" d="${fullRoad}" />
          <path class="road-dash-dim" d="${fullRoad}" />
          ${cur > 1 ? `<path class="road-lit" d="${litRoad}" /><path class="road-dash" d="${litRoad}" />` : ''}
        </svg>
        ${nodes}
      </div>
    </div>
    ${renderBottomDock(s, playIcon)}
  </div>`;
}
