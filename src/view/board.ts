import { GEMS, isAdjacent, SIZE } from '../core/grid';
import type { LabAction, LabState, Tile } from '../core/types';

let [wrap, cv, ctx, atlas]: [
  HTMLDivElement | null,
  HTMLCanvasElement | null,
  CanvasRenderingContext2D | null,
  HTMLImageElement | null,
] = [null, null, null, null];
let [cur, sel]: [LabState | null, number | null] = [null, null];
let [down, pulse] = [-1, 0];

function cellAt(c: HTMLCanvasElement, e: PointerEvent): number {
  const r = c.getBoundingClientRect();
  const [col, row] = [
    Math.floor(((e.clientX - r.left) / Math.max(1, r.width)) * SIZE),
    Math.floor(((e.clientY - r.top) / Math.max(1, r.height)) * SIZE),
  ];
  return col >= 0 && col < SIZE && row >= 0 && row < SIZE ? row * SIZE + col : -1;
}
function onDown(e: PointerEvent, onAct: (a: LabAction) => void): void {
  if (!cv || !cur) return;
  const cell = cellAt(cv, e);
  if (cell < 0) return;
  if (cur.armed !== null) {
    sel = null;
    onAct({ kind: 'aim', cell });
    return;
  }
  down = cell;
  if (sel !== null && isAdjacent(sel, cell)) {
    onAct({ kind: 'swap', a: sel, b: cell });
    [sel, down] = [null, -1];
    return;
  }
  sel = sel === cell ? null : cell;
}
export function mountBoard(parent: HTMLElement, onAct: (a: LabAction) => void): void {
  [wrap, cv] = [document.createElement('div'), document.createElement('canvas')];
  [wrap.className, cv.width, cv.height, cv.className] = ['lab-wrap', 560, 560, 'lab-canvas'];
  wrap.appendChild(cv);
  parent.appendChild(wrap);
  [ctx, atlas] = [cv.getContext('2d'), new Image()];
  atlas.src = './ui/tiles.webp';
  cv.addEventListener('pointerdown', (e) => onDown(e, onAct));
  cv.addEventListener('pointermove', (e) => {
    if (!cv || down < 0 || cur?.armed !== null) return;
    const cell = cellAt(cv, e);
    if (cell >= 0 && isAdjacent(down, cell)) {
      onAct({ kind: 'swap', a: down, b: cell });
      [down, sel] = [-1, null];
    }
  });
  cv.addEventListener('pointerup', () => (down = -1));
}
export function syncBoard(lab: LabState | null): void {
  cur = lab;
  if (wrap) wrap.style.display = lab ? 'flex' : 'none';
  if (lab?.armed !== null) sel = null;
}
function drawTile(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement,
  t: Tile,
  rect: readonly [number, number, number],
): void {
  const [x, y, s] = rect;
  const [pad, ix] = [s * 0.08, t.kind === 'prism' ? 6 : GEMS.indexOf(t.gem)];
  if (img.complete && img.naturalWidth > 0)
    c.drawImage(img, ix * 128, 0, 128, 128, x + pad, y + pad, s - pad * 2, s - pad * 2);
  else {
    c.fillStyle = '#e8b04a';
    c.fillRect(x + pad, y + pad, s - pad * 2, s - pad * 2);
  }
  if (t.kind === 'gem' && t.power !== 'none') {
    [c.strokeStyle, c.lineWidth] = [t.power === 'bomb' ? '#ff9f43' : '#5ef2ff', 3];
    c.strokeRect(x + 4, y + 4, s - 8, s - 8);
  }
}
function drawCell(c: CanvasRenderingContext2D, lab: LabState, img: HTMLImageElement, i: number): void {
  const s = 560 / SIZE;
  const [x, y] = [(i % SIZE) * s, Math.floor(i / SIZE) * s];
  c.fillStyle = (Math.floor(i / SIZE) + (i % SIZE)) % 2 === 0 ? 'rgba(24,18,16,0.92)' : 'rgba(16,12,11,0.92)';
  c.fillRect(x, y, s, s);
  const t = lab.grid[i];
  if (t) drawTile(c, img, t, [x, y, s]);
  if (lab.locks.includes(i)) {
    [c.strokeStyle, c.lineWidth] = ['#e8b04a', 4];
    c.strokeRect(x + 6, y + 6, s - 12, s - 12);
  }
  if (sel === i || lab.armed !== null) {
    [c.strokeStyle, c.lineWidth] = [
      lab.armed !== null ? `rgba(94,242,255,${0.4 + 0.3 * Math.sin(pulse)})` : '#ffd66b',
      lab.armed !== null ? 2 : 3.5,
    ];
    c.strokeRect(x + 3, y + 3, s - 6, s - 6);
  }
}
export function drawBoard(dt: number): void {
  if (!ctx || !cur || !atlas) return;
  pulse += dt * 4;
  ctx.clearRect(0, 0, 560, 560);
  for (let i = 0; i < SIZE * SIZE; i += 1) drawCell(ctx, cur, atlas, i);
}
