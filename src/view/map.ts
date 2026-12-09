import { levelSpec } from '../core/levels';
import type { GameState, Stars } from '../core/types';

const X_PATTERN = [24, 72, 28, 74, 30] as const;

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

function renderNode(
  lv: number,
  cur: number,
  stars: Readonly<Record<string, Stars>>,
  pos: readonly [number, number],
): string {
  const spec = levelSpec(lv, 1);
  const cls = nodeClass(lv, cur);
  const crown = lv === cur ? '<img class="pin-crown" src="./items/crown.webp" alt="" />' : '';
  const chest =
    spec.chest === true && lv >= cur
      ? '<span class="chest-tag"><img class="ch-mini" src="./ui/coin.webp" alt="" />BONUS</span>'
      : '';
  const disabled = lv > cur ? ' disabled' : '';
  return `<button class="m-node${cls}" style="left:${pos[0]}%;top:${pos[1]}px" data-act="playStage" data-level="${lv}"${disabled}>
    ${crown}${chest}
    <span class="m-disc">${lv}</span>
    <span class="m-name">${spec.name}</span>
    ${miniStars(stars[String(lv)])}
  </button>`;
}

export function renderSagaMap(s: GameState, playIcon: string): string {
  const cur = s.save.level;
  const start = Math.max(1, cur - 1);
  const levels = [start, start + 1, start + 2, start + 3, start + 4];
  const stepY = 52;
  const pts = levels.map((_, i): readonly [number, number] => [
    X_PATTERN[(start + i - 1) % X_PATTERN.length] ?? 50,
    46 + (4 - i) * stepY,
  ]);
  const svgPts = pts.map(([px, py]): readonly [number, number] => [px * 3.2, py]);
  const road = buildCurvePath(svgPts);
  const curSpec = levelSpec(cur, 1);
  const nodes = levels.map((lv, i) => renderNode(lv, cur, s.save.stars, pts[i] ?? [50, 100])).join('');
  return `<div class="modal-backdrop"><div class="card map-card">
    <h1 class="sr-only">GLAM SORT!</h1>
    <img class="hero-logo map-logo" src="./ui/logo.webp" alt="GLAM SORT!" draggable="false" />
    <div class="saga-board">
      <svg class="saga-svg" viewBox="0 0 320 310" preserveAspectRatio="none" aria-hidden="true">
        <path class="road-shadow" d="${road}" />
        <path class="road-base" d="${road}" />
        <path class="road-dash" d="${road}" />
      </svg>
      ${nodes}
    </div>
    <button class="cta-btn pink" data-act="start">${playIcon} PLAY STAGE ${cur} · ${curSpec.name}</button>
    <div class="hero-meta">
      <span><img class="ic3d" src="./ui/star.webp" alt="" /> Best ${s.save.bestScore.toLocaleString()}</span>
      <span><img class="ic3d" src="./ui/coin.webp" alt="" /> ${s.save.coins}</span>
    </div>
  </div></div>`;
}
