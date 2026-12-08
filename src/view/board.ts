import { GEMS, isAdjacent, SIZE } from '../core/grid';
import type { LabAction, LabState, Tile } from '../core/types';

type Spark = [number, number, number, number, number, string];
type Pop = [string, number, number];
const COLS = ['#ffd166', '#ff4d7d', '#2ee6d6', '#c77dff', '#ff9f43'];
const QUIPS = ['NICE!', 'SO JUICY!', 'SLAY!', 'MEGA CRUSH!'];
let [wrap, cv]: [HTMLDivElement | null, HTMLCanvasElement | null] = [null, null];
let [ctx, atlas]: [CanvasRenderingContext2D | null, HTMLImageElement | null] = [null, null];
let [cur, sel, pop]: [LabState | null, number | null, Pop | null] = [null, null, null];
let [down, pulse, animIx, animT] = [-1, 0, 0, 0];
let [frames, sparks]: [readonly (readonly (Tile | null)[])[], Spark[]] = [[], []];

function cellAt(c: HTMLCanvasElement, e: PointerEvent): number {
  const r = c.getBoundingClientRect();
  const [col, row] = [
    Math.floor(((e.clientX - r.left) / Math.max(1, r.width)) * SIZE),
    Math.floor(((e.clientY - r.top) / Math.max(1, r.height)) * SIZE),
  ];
  return col >= 0 && col < SIZE && row >= 0 && row < SIZE ? row * SIZE + col : -1;
}
const BSIZE = 784;
function burst(grid: readonly (Tile | null)[]): void {
  const s = BSIZE / SIZE;
  grid.forEach((cell, i) => {
    if (cell !== null) return;
    const [cx, cy] = [((i % SIZE) + 0.5) * s, (Math.floor(i / SIZE) + 0.5) * s];
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * Math.PI * 2 + (i % 3);
      sparks.push([cx, cy, Math.cos(a) * 190, Math.sin(a) * 190 - 50, 0.45, COLS[(i + k) % 5] ?? '#ffd166']);
    }
  });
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
  } else sel = sel === cell ? null : cell;
}
export function mountBoard(parent: HTMLElement, onAct: (a: LabAction) => void): void {
  [wrap, cv] = [document.createElement('div'), document.createElement('canvas')];
  [wrap.className, cv.width, cv.height, cv.className] = ['lab-wrap', BSIZE, BSIZE, 'lab-canvas'];
  parent.appendChild(wrap).appendChild(cv);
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
function kick(fs: readonly (readonly (Tile | null)[])[]): void {
  [frames, animIx, animT] = [fs, 0, 0];
  if (fs[0]) burst(fs[0]);
  pop = [QUIPS[Math.min(3, fs.length >> 1)] ?? 'NICE!', 380, 0.85];
}
export function syncBoard(lab: LabState | null): void {
  const prev = cur;
  cur = lab;
  if (wrap) wrap.style.display = lab ? 'flex' : 'none';
  if (!lab) return;
  if (lab.armed !== null) sel = null;
  if (lab !== prev && lab.frames.length > 0) kick(lab.frames);
}
function drawTile(c: CanvasRenderingContext2D, t: Tile, rect: readonly [number, number, number]): void {
  const [x, y, s] = rect;
  const [pad, ix] = [
    s * (0.07 - (frames.length > 0 ? Math.sin(animT * 26) * 0.02 : 0)),
    t.kind === 'prism' ? 6 : GEMS.indexOf(t.gem),
  ];
  if (atlas && atlas.naturalWidth > 0)
    c.drawImage(atlas, ix * 128, 0, 128, 128, x + pad, y + pad, s - pad * 2, s - pad * 2);
  if (t.kind === 'gem' && t.power !== 'none') {
    [c.strokeStyle, c.lineWidth] = [t.power === 'bomb' ? '#ff4d7d' : '#2ee6d6', 4];
    c.strokeRect(x + 4, y + 4, s - 8, s - 8);
  }
}
function drawCell(c: CanvasRenderingContext2D, lab: LabState, grid: readonly (Tile | null)[], i: number): void {
  const [s, x, y, t] = [BSIZE / SIZE, (i % SIZE) * (BSIZE / SIZE), Math.floor(i / SIZE) * (BSIZE / SIZE), grid[i]];
  c.fillStyle = (Math.floor(i / SIZE) + (i % SIZE)) % 2 === 0 ? '#321b47' : '#261438';
  c.fillRect(x, y, s, s);
  if (t) drawTile(c, t, [x, y, s]);
  if (lab.locks.includes(i)) {
    [c.strokeStyle, c.lineWidth] = ['#ffd166', 4];
    c.strokeRect(x + 6, y + 6, s - 12, s - 12);
  }
  if (sel !== i && lab.armed === null) return;
  [c.strokeStyle, c.lineWidth] = [
    lab.armed !== null ? `rgba(46,230,214,${0.5 + 0.35 * Math.sin(pulse)})` : '#ffd166',
    4,
  ];
  c.strokeRect(x + 3, y + 3, s - 6, s - 6);
}
function drawFx(c: CanvasRenderingContext2D, dt: number): void {
  sparks = sparks.filter((p) => p[4] > dt);
  for (const p of sparks) {
    [p[0], p[1], p[3], p[4]] = [p[0] + p[2] * dt, p[1] + p[3] * dt, p[3] + 320 * dt, p[4] - dt];
    c.fillStyle = p[5];
    c.beginPath();
    c.arc(p[0], p[1], 4 + p[4] * 8, 0, Math.PI * 2);
    c.fill();
  }
  if (!pop) return;
  [pop[1], pop[2]] = [pop[1] - 45 * dt, pop[2] - dt];
  if (pop[2] <= 0) return ((pop = null), undefined);
  [c.font, c.textAlign, c.fillStyle, c.strokeStyle, c.lineWidth] = [
    '900 58px system-ui,sans-serif',
    'center',
    '#ffd166',
    '#2a0f3d',
    10,
  ];
  c.strokeText(pop[0], 392, pop[1]);
  c.fillText(pop[0], 392, pop[1]);
}
export function drawBoard(dt: number): void {
  if (!ctx || !cur) return;
  pulse += dt * 5;
  if (frames.length > 0 && (animT += dt) >= 0.13) {
    [animT, animIx] = [0, animIx + 1];
    const next = frames[animIx];
    if (next) burst(next);
    else [frames, animIx] = [[], 0];
  }
  const grid = frames[animIx] ?? cur.grid;
  ctx.clearRect(0, 0, BSIZE, BSIZE);
  for (let i = 0; i < SIZE * SIZE; i += 1) drawCell(ctx, cur, grid, i);
  drawFx(ctx, dt);
}
