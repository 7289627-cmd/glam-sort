import { ITEMS } from '../core/types';
import type { FxEvent } from '../core/types';

type Flyer = { img: HTMLImageElement; x0: number; y0: number; x1: number; y1: number; t: number; dur: number };
type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  col: string;
  img?: HTMLImageElement;
  rot: number;
  vr: number;
};
type Ring = { x: number; y: number; r: number; maxR: number; life: number; max: number; col: string };
type Banner = { text: string; sub: string; x: number; y: number; t: number; dur: number; col: string; big: boolean };
type Mote = { x: number; y: number; vy: number; r: number; a: number; ph: number };

const COLORS = ['#ff3b7f', '#ffd166', '#38bdf8', '#22d3ee', '#c084fc', '#4ade80'] as const;
const CALLOUTS = ['SWEET!', 'GOOD!', 'GREAT!', 'AMAZING!', 'UNBELIEVABLE!', 'GLAM FEVER!!'] as const;

let cvs: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let vw = 0;
let vh = 0;
let flyers: Flyer[] = [];
let sparks: Spark[] = [];
let rings: Ring[] = [];
let banners: Banner[] = [];
const motes: Mote[] = [];
const imgs = new Map<string, HTMLImageElement>();

function loadImg(key: string, src: string): void {
  const im = new Image();
  im.src = src;
  imgs.set(key, im);
}

export function preloadItems(): void {
  for (const k of ITEMS) loadImg(k, `./items/${k}.webp`);
  for (const u of ['star', 'coin', 'fire']) loadImg(u, `./ui/${u}.webp`);
}

function seedMotes(): void {
  if (motes.length > 0 || vw <= 0) return;
  for (let i = 0; i < 18; i += 1) {
    motes.push({
      x: (i / 18) * vw,
      y: ((i * 73) % 100) * 0.01 * vh,
      vy: 10 + (i % 4) * 5,
      r: 2 + (i % 3),
      a: 0.3 + (i % 4) * 0.12,
      ph: i * 1.1,
    });
  }
}

export function mountFxCanvas(host: HTMLElement): void {
  cvs = document.createElement('canvas');
  cvs.className = 'fx-canvas';
  host.appendChild(cvs);
  ctx = cvs.getContext('2d');
  const fit = (): void => {
    if (!cvs || !ctx) return;
    const dpr = Math.min(3, window.devicePixelRatio > 0 ? window.devicePixelRatio : 1);
    vw = window.innerWidth;
    vh = window.innerHeight;
    cvs.width = Math.round(vw * dpr);
    cvs.height = Math.round(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seedMotes();
  };
  fit();
  window.addEventListener('resize', fit);
}

function centerOf(sel: string): readonly [number, number] | null {
  const el = document.querySelector(sel);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}

function spriteFor(i: number): HTMLImageElement | undefined {
  if (i % 4 !== 0) return undefined;
  return imgs.get(i % 8 === 0 ? 'coin' : 'star');
}

function burstAt(x: number, y: number, count: number, speed: number): void {
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count + (i % 3) * 0.14;
    const spd = speed * (0.55 + ((i * 37) % 10) / 14);
    const img = spriteFor(i);
    sparks.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 125,
      life: 0.72,
      max: 0.72,
      r: img ? 16 : 5 + (i % 4) * 2.2,
      col: COLORS[i % COLORS.length] ?? '#ff3b7f',
      ...(img ? { img } : {}),
      rot: i * 0.7,
      vr: (i % 2 === 0 ? 1 : -1) * 5.5,
    });
  }
}

function popMid(slots: readonly number[]): readonly [number, number] {
  const slot = slots[1] ?? slots[0] ?? 1;
  return centerOf(`[data-tray="${slot}"]`) ?? [vw / 2, vh * 0.78];
}

function emitPop(ev: Extract<FxEvent, { kind: 'pop' }>): void {
  const [mx, my] = popMid(ev.slots);
  const big = ev.combo >= 2;
  const col = big ? '#ffd166' : '#ff5e96';
  rings.push({ x: mx, y: my, r: 16, maxR: big ? 135 : 95, life: 0.38, max: 0.38, col });
  burstAt(mx, my, big ? 30 : 20, big ? 310 : 240);
  const label = CALLOUTS[Math.min(CALLOUTS.length - 1, Math.max(0, ev.combo - 1))] ?? 'SWEET!';
  banners = [{ text: label, sub: `+${ev.pts}`, x: mx, y: my - 32, t: 0, dur: 0.95, col, big }];
}

function emitFly(ev: Extract<FxEvent, { kind: 'fly' }>): void {
  const a = centerOf(`[data-cubby="${ev.fromCubby}"][data-slot="${ev.fromSlot}"]`);
  const b = centerOf(`[data-tray="${ev.toSlot}"]`);
  const img = imgs.get(ev.item);
  if (a && b && img) flyers.push({ img, x0: a[0], y0: a[1], x1: b[0], y1: b[1], t: 0, dur: 0.21 });
}

export function emitFx(events: readonly FxEvent[]): void {
  for (const ev of events) {
    if (ev.kind === 'fly') emitFly(ev);
    else if (ev.kind === 'pop') emitPop(ev);
    else if (ev.kind === 'win') {
      flyers = [];
      banners = [];
      burstAt(vw * 0.22, vh * 0.34, 28, 340);
      burstAt(vw * 0.78, vh * 0.34, 28, 340);
    }
  }
}

function drawMotes(c: CanvasRenderingContext2D, dt: number): void {
  for (const m of motes) {
    m.y -= m.vy * dt;
    m.ph += dt * 1.6;
    if (m.y < -12) m.y = vh + 12;
    c.globalAlpha = m.a * (0.65 + 0.35 * Math.sin(m.ph));
    c.fillStyle = '#fff5d6';
    c.beginPath();
    c.arc(m.x + Math.sin(m.ph) * 14, m.y, m.r, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}

function drawRings(c: CanvasRenderingContext2D, dt: number): void {
  rings = rings.filter((g) => (g.life -= dt) > 0);
  for (const g of rings) {
    const u = 1 - g.life / g.max;
    c.globalAlpha = (1 - u) * 0.85;
    c.strokeStyle = g.col;
    c.lineWidth = 8 * (1 - u) + 1;
    c.beginPath();
    c.arc(g.x, g.y, g.r + (g.maxR - g.r) * u, 0, Math.PI * 2);
    c.stroke();
  }
  c.globalAlpha = 1;
}

function drawFlyers(c: CanvasRenderingContext2D, dt: number): void {
  flyers = flyers.filter((f) => (f.t += dt) < f.dur);
  for (const f of flyers) {
    const u = Math.min(1, f.t / f.dur);
    const e = 1 - (1 - u) * (1 - u);
    const x = f.x0 + (f.x1 - f.x0) * e;
    const y = f.y0 + (f.y1 - f.y0) * e - Math.sin(u * Math.PI) * 76;
    const sz = 72 * (1 + Math.sin(u * Math.PI) * 0.28);
    if (f.img.naturalWidth > 0) c.drawImage(f.img, x - sz / 2, y - sz / 2, sz, sz);
  }
}

function drawSparks(c: CanvasRenderingContext2D, dt: number): void {
  sparks = sparks.filter((p) => (p.life -= dt) > 0);
  for (const p of sparks) {
    [p.x, p.y, p.vy, p.rot] = [p.x + p.vx * dt, p.y + p.vy * dt, p.vy + 520 * dt, p.rot + p.vr * dt];
    c.globalAlpha = Math.max(0, p.life / p.max);
    if (p.img && p.img.naturalWidth > 0) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.drawImage(p.img, -p.r, -p.r, p.r * 2, p.r * 2);
      c.restore();
    } else {
      c.fillStyle = p.col;
      c.beginPath();
      c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.globalAlpha = 1;
}

function drawBanners(c: CanvasRenderingContext2D, dt: number): void {
  banners = banners.filter((b) => (b.t += dt) < b.dur);
  c.textAlign = 'center';
  for (const b of banners) {
    const u = b.t / b.dur;
    const pop = u < 0.16 ? 0.5 + (u / 0.16) * 0.68 : 1.18 - Math.min(0.18, (u - 0.16) * 0.9);
    c.save();
    c.globalAlpha = u > 0.72 ? Math.max(0, (1 - u) / 0.28) : 1;
    c.translate(b.x, b.y - u * 54);
    c.scale(pop, pop);
    c.font = `900 ${b.big ? 30 : 24}px system-ui, -apple-system, sans-serif`;
    c.lineWidth = 7;
    c.strokeStyle = '#3b1048';
    c.strokeText(b.text, 0, 0);
    c.fillStyle = '#fff';
    c.fillText(b.text, 0, -2);
    c.font = '900 18px system-ui, -apple-system, sans-serif';
    c.lineWidth = 5;
    c.strokeText(b.sub, 0, 22);
    c.fillStyle = b.col;
    c.fillText(b.sub, 0, 21);
    c.restore();
  }
  c.globalAlpha = 1;
}

export function tickFx(dt: number): void {
  if (!ctx) return;
  ctx.clearRect(0, 0, vw, vh);
  drawMotes(ctx, dt);
  drawRings(ctx, dt);
  drawFlyers(ctx, dt);
  drawSparks(ctx, dt);
  drawBanners(ctx, dt);
}
