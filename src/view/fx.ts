import { ITEMS, type FxEvent, type ItemKind } from '../core/types';

type Flyer = { img: HTMLImageElement; x0: number; y0: number; x1: number; y1: number; t: number; dur: number };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; col: string };
type Banner = { text: string; x: number; y: number; life: number; col: string };

const COLORS = ['#ff3b7f', '#ffb703', '#00c9b1', '#9b5de5', '#ff6d00', '#38bdf8'];
const CALLOUTS = ['SWEET!', 'GLAM ×2!', 'SO GOOD ×3!', 'ICONIC ×4!', 'FEVER ×5!'];

let cv: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let [vw, vh] = [1280, 720];
const imgs = new Map<ItemKind, HTMLImageElement>();
let flyers: Flyer[] = [];
let sparks: Spark[] = [];
let banners: Banner[] = [];

export function preloadItems(): void {
  for (const k of ITEMS) {
    const img = new Image();
    img.src = `./items/${k}.webp`;
    imgs.set(k, img);
  }
}

export function mountFxCanvas(root: HTMLElement): void {
  cv = document.createElement('canvas');
  cv.className = 'fx-canvas';
  root.appendChild(cv);
  ctx = cv.getContext('2d');
  const fit = (): void => {
    if (!cv) return;
    const dpr = Math.min(3, window.devicePixelRatio > 0 ? window.devicePixelRatio : 1);
    [vw, vh] = [window.innerWidth > 0 ? window.innerWidth : 1280, window.innerHeight > 0 ? window.innerHeight : 720];
    [cv.width, cv.height] = [Math.round(vw * dpr), Math.round(vh * dpr)];
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  fit();
  window.addEventListener('resize', fit);
}

function centerOf(sel: string): readonly [number, number] | null {
  const r = document.querySelector(sel)?.getBoundingClientRect();
  return r && r.width > 0 ? [r.left + r.width / 2, r.top + r.height / 2] : null;
}

function burstAt(x: number, y: number, count: number, spread = 240): void {
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count + (i % 3) * 0.2;
    const spd = spread * (0.55 + ((i * 37) % 100) / 140);
    sparks.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 90,
      life: 0.62,
      max: 0.62,
      r: 5 + (i % 4) * 2,
      col: COLORS[i % COLORS.length] ?? '#ff3b7f',
    });
  }
}

function popText(ev: Extract<FxEvent, { kind: 'pop' }>): string {
  if (ev.vip) return `VIP +${ev.coins}!`;
  return CALLOUTS[Math.min(4, Math.max(0, ev.combo - 1))] ?? 'SWEET!';
}

function emitPop(ev: Extract<FxEvent, { kind: 'pop' }>): void {
  const slot = ev.slots[1] ?? ev.slots[0] ?? 1;
  const mid = centerOf(`[data-tray="${slot}"]`) ?? [vw / 2, vh * 0.8];
  burstAt(mid[0], mid[1], ev.vip ? 28 : 18, ev.vip ? 300 : 230);
  banners.push({ text: popText(ev), x: mid[0], y: mid[1] - 26, life: 0.9, col: ev.vip ? '#ffb703' : '#ff3b7f' });
}

function emitFly(ev: Extract<FxEvent, { kind: 'fly' }>): void {
  const a = centerOf(`[data-cubby="${ev.fromCubby}"][data-slot="${ev.fromSlot}"]`);
  const b = centerOf(`[data-tray="${ev.toSlot}"]`);
  const img = imgs.get(ev.item);
  if (a && b && img) flyers.push({ img, x0: a[0], y0: a[1], x1: b[0], y1: b[1], t: 0, dur: 0.22 });
}

function emitUnlock(cubbyId: number): void {
  const pt = centerOf(`[data-cubby-box="${cubbyId}"]`);
  if (!pt) return;
  burstAt(pt[0], pt[1], 20, 220);
  banners.push({ text: 'UNLOCKED!', x: pt[0], y: pt[1], life: 0.9, col: '#00c9b1' });
}

function emitOne(ev: FxEvent): void {
  if (ev.kind === 'fly') emitFly(ev);
  else if (ev.kind === 'pop') emitPop(ev);
  else if (ev.kind === 'unlock') emitUnlock(ev.cubbyId);
  else if (ev.kind === 'win') {
    flyers = [];
    banners = [];
    burstAt(vw * 0.22, vh * 0.34, 26, 320);
    burstAt(vw * 0.78, vh * 0.34, 26, 320);
  }
}

export function emitFx(events: readonly FxEvent[]): void {
  for (const ev of events) emitOne(ev);
}

export function tickFx(dt: number): void {
  if (!ctx) return;
  ctx.clearRect(0, 0, vw, vh);
  flyers = flyers.filter((f) => (f.t += dt) < f.dur);
  for (const f of flyers) {
    const u = Math.min(1, f.t / f.dur);
    const e = 1 - (1 - u) * (1 - u);
    const x = f.x0 + (f.x1 - f.x0) * e;
    const y = f.y0 + (f.y1 - f.y0) * e - Math.sin(u * Math.PI) * 68;
    const sz = 66 * (1 + Math.sin(u * Math.PI) * 0.24);
    if (f.img.naturalWidth > 0) ctx.drawImage(f.img, x - sz / 2, y - sz / 2, sz, sz);
  }
  sparks = sparks.filter((p) => (p.life -= dt) > 0);
  for (const p of sparks) {
    [p.x, p.y, p.vy] = [p.x + p.vx * dt, p.y + p.vy * dt, p.vy + 460 * dt];
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.col;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (p.life / p.max), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  banners = banners.filter((b) => (b.life -= dt) > 0);
  for (const b of banners) {
    b.y -= 52 * dt;
    ctx.globalAlpha = Math.min(1, b.life * 2);
    [ctx.font, ctx.textAlign, ctx.lineWidth, ctx.strokeStyle, ctx.fillStyle] = [
      '900 28px system-ui,sans-serif',
      'center',
      6,
      '#fff',
      b.col,
    ];
    ctx.strokeText(b.text, b.x, b.y);
    ctx.fillText(b.text, b.x, b.y);
  }
  ctx.globalAlpha = 1;
}
