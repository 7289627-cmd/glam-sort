import { DUST_COLS, DUST_ROWS, dustRatio } from '../core/mini';
import type { Examine, MiniAction, MiniGameState } from '../core/types';
import { esc } from './fx';

type MiniUi = Readonly<{
  wrap: HTMLDivElement;
  h: Element;
  p: Element;
  c: HTMLCanvasElement;
  sh: HTMLElement;
  b: HTMLElement;
}>;
let ui: MiniUi | null = null;
let [mode, brushing]: [MiniGameState['game'], boolean] = ['dust', false];
function drawDust(c: HTMLCanvasElement, brushed: readonly number[]): void {
  const ctx = c.getContext('2d');
  if (!ctx) return;
  [ctx.fillStyle, ctx.strokeStyle, ctx.lineWidth] = ['#1b1614', '#e8b04a', 2];
  ctx.fillRect(0, 0, 360, 240);
  for (let r = 12; r < 84; r += 9) {
    ctx.beginPath();
    ctx.ellipse(180, 120, r * 0.72, r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(130,124,118,0.92)';
  const [cw, ch] = [360 / DUST_COLS, 240 / DUST_ROWS];
  for (let i = 0; i < DUST_COLS * DUST_ROWS; i += 1)
    if (!brushed.includes(i)) ctx.fillRect((i % DUST_COLS) * cw, Math.floor(i / DUST_COLS) * ch, cw + 1, ch + 1);
}
function ringCol(i: number, ring: number): string {
  if (i < ring) return '#33d17a';
  return i === ring ? '#e8b04a' : '#584b3e';
}
function drawTumbler(c: HTMLCanvasElement, ring: 0 | 1 | 2, deg: readonly [number, number, number]): void {
  const ctx = c.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, 360, 240);
  [108, 76, 44].forEach((r, i) => {
    const rad = (((deg[i] ?? 0) - 90) * Math.PI) / 180;
    [ctx.strokeStyle, ctx.lineWidth] = [ringCol(i, ring), 18];
    ctx.beginPath();
    ctx.arc(180, 120, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.arc(180 + Math.cos(rad) * r, 120 + Math.sin(rad) * r, 8, 0, Math.PI * 2);
    ctx.fill();
  });
  [ctx.fillStyle] = ['#e0485a'];
  ctx.fillRect(177, 0, 6, 22);
}
function brushCells(c: HTMLCanvasElement, e: PointerEvent): readonly number[] {
  const r = c.getBoundingClientRect();
  const [cx, cy] = [
    ((e.clientX - r.left) / Math.max(1, r.width)) * DUST_COLS,
    ((e.clientY - r.top) / Math.max(1, r.height)) * DUST_ROWS,
  ];
  return [-1, 0, 1].flatMap((dr) =>
    [-1, 0, 1].flatMap((dc) => {
      const [col, row] = [Math.floor(cx + dc), Math.floor(cy + dr)];
      return col >= 0 && col < DUST_COLS && row >= 0 && row < DUST_ROWS ? [row * DUST_COLS + col] : [];
    }),
  );
}
export function mountMini(parent: HTMLElement, onAct: (a: MiniAction) => void): void {
  const wrap = document.createElement('div');
  wrap.className = 'mini-card';
  wrap.innerHTML =
    '<h3></h3><p></p><canvas width="360" height="240" class="mini-canvas"></canvas><div></div><button class="btn gold">LOCK PIN</button>';
  parent.appendChild(wrap);
  const [h, p, c, sh, b] = [wrap.children[0], wrap.children[1], wrap.children[2], wrap.children[3], wrap.children[4]];
  if (!h || !p || !(c instanceof HTMLCanvasElement) || !(sh instanceof HTMLElement) || !(b instanceof HTMLElement))
    return;
  ui = { wrap, h, p, c, sh, b };
  c.addEventListener('pointerdown', (e) => {
    if (mode === 'tumbler') onAct({ kind: 'stop' });
    if (mode !== 'dust') return;
    brushing = true;
    onAct({ kind: 'brush', cells: brushCells(c, e) });
  });
  c.addEventListener(
    'pointermove',
    (e) => brushing && mode === 'dust' && onAct({ kind: 'brush', cells: brushCells(c, e) }),
  );
  window.addEventListener('pointerup', () => (brushing = false));
  b.addEventListener('click', () => mode === 'tumbler' && onAct({ kind: 'stop' }));
  sh.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('[data-strip]') : null;
    if (btn instanceof HTMLElement) onAct({ kind: 'pick', strip: Number(btn.dataset['strip'] ?? -1) });
  });
}
export const hideMini = (): void => {
  if (ui) ui.wrap.style.display = 'none';
};
export function syncMini(m: MiniGameState, test: Examine, prompt: string): void {
  if (!ui) return;
  [ui.wrap.style.display, mode, ui.c.style.display, ui.sh.style.display, ui.b.style.display] = [
    'flex',
    m.game,
    m.game === 'shred' ? 'none' : 'block',
    m.game === 'shred' ? 'block' : 'none',
    m.game === 'tumbler' ? 'inline-flex' : 'none',
  ];
  if (m.game === 'dust') {
    [ui.h.textContent, ui.p.textContent] = [
      `FINGERPRINT DUSTING · ${Math.round(dustRatio(m.brushed) * 100)}%`,
      `Rub powder (${m.left.toFixed(1)}s) · ${prompt}`,
    ];
    drawDust(ui.c, m.brushed);
    return;
  }
  if (m.game === 'tumbler') {
    [ui.h.textContent, ui.p.textContent] = [
      `BRASS SAFE TUMBLER · RING ${m.ring + 1}/3`,
      `Tap when notch passes red pin (${m.left.toFixed(1)}s)`,
    ];
    drawTumbler(ui.c, m.ring, m.deg);
    return;
  }
  const words = (test.game === 'shred' ? test.note : '').split(' ');
  const per = Math.max(1, Math.ceil(words.length / 6));
  const st = Array.from({ length: 6 }, (_, i) => words.slice(i * per, (i + 1) * per).join(' '));
  [ui.h.textContent, ui.p.textContent] = [`SHREDDED NOTE · ${m.left.toFixed(1)}s`, 'Tap two strips to reassemble'];
  ui.sh.innerHTML = `<div class="shred-row">${m.order.map((o, pos) => `<button class="shred-strip${m.held === pos ? ' held' : ''}" data-strip="${pos}"><span>${o + 1}</span><b>${esc(st[o] ?? '·')}</b></button>`).join('')}</div>`;
}
