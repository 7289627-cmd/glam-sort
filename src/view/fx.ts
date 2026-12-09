import { ITEM_POOL } from '../core/levels';
import type { FxEvent } from '../core/types';
import * as amb from './ambient';

type Flyer = {
  img: HTMLImageElement;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  dur: number;
  sz: number;
};
type Slam = { img: HTMLImageElement; x0: number; y0: number; tx: number; ty: number; t: number; dur: number };
type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  col: string;
  rot: number;
  vr: number;
};

const COLORS = ['#ff3b7f', '#ffd166', '#38bdf8', '#22d3ee', '#c084fc', '#4ade80'] as const;
const CALLOUTS = ['NICE!', 'GREAT!', 'SUPER!', 'AWESOME!', 'AMAZING!', 'UNSTOPPABLE!'] as const;

let cvs: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let vw = 0;
let vh = 0;
let flyers: Flyer[] = [];
let slams: Slam[] = [];
let sparks: Spark[] = [];
const imgs = new Map<string, HTMLImageElement>();

export function preloadItems(): void {
  for (const k of ITEM_POOL) {
    const im = new Image();
    im.src = `./items/${k}.webp`;
    if (typeof im.decode === 'function') void im.decode().catch(() => undefined);
    imgs.set(k, im);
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
    amb.seedPetals(vw, vh);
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

function burstAt(x: number, y: number, count: number, speed: number): void {
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count + (i % 3) * 0.14;
    const spd = speed * (0.55 + ((i * 37) % 10) / 14);
    sparks.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 125,
      life: 0.7,
      max: 0.7,
      r: 4 + (i % 4) * 2.2,
      col: COLORS[i % COLORS.length] ?? '#ff3b7f',
      rot: i * 0.7,
      vr: (i % 2 === 0 ? 1 : -1) * 5.5,
    });
  }
}

function spawnSlams(slots: readonly number[], item: string, mid: readonly [number, number]): void {
  const img = imgs.get(item);
  if (!img) return;
  for (const sl of slots) {
    const pt = centerOf(`[data-tray="${sl}"]`) ?? mid;
    slams.push({ img, x0: pt[0], y0: pt[1], tx: mid[0], ty: mid[1], t: 0, dur: 0.15 });
  }
}

function emitPop(ev: Extract<FxEvent, { kind: 'pop' }>): void {
  const mid = centerOf(`[data-tray="${ev.slots[1] ?? 1}"]`) ?? [vw / 2, vh * 0.78];
  spawnSlams(ev.slots, ev.item, mid);
  const col = ev.combo >= 2 ? '#ffd166' : '#ff5e96';
  amb.addRing(mid[0], mid[1], ev.combo >= 2 ? 150 : 105, col);
  burstAt(mid[0], mid[1], ev.combo >= 2 ? 30 : 20, ev.combo >= 2 ? 320 : 235);
  const text = CALLOUTS[Math.min(CALLOUTS.length - 1, Math.max(0, ev.combo - 1))] ?? 'NICE!';
  amb.setBanner({ text, sub: `+${ev.pts}`, x: mid[0], y: mid[1] - 34, t: 0, dur: 0.92, col, big: ev.combo >= 2 });
}

const FX_EMIT: Readonly<Partial<Record<FxEvent['kind'], (ev: FxEvent) => void>>> = {
  fly: (ev) => {
    if (ev.kind !== 'fly') return;
    const a = centerOf(`[data-cell="${ev.fromCell}"]`);
    const b = centerOf(`[data-tray="${ev.toSlot}"]`);
    const img = imgs.get(ev.item);
    if (a && b && img) flyers.push({ img, x0: a[0], y0: a[1], x1: b[0], y1: b[1], t: 0, dur: 0.2, sz: 78 });
  },
  pop: (ev) => {
    if (ev.kind === 'pop') emitPop(ev);
  },
  cellClear: (ev) => {
    if (ev.kind !== 'cellClear') return;
    const from = centerOf(`[data-cell-box="${ev.cellId}"]`);
    if (!from) return;
    amb.addRing(from[0], from[1], 105, '#ffd166');
    burstAt(from[0], from[1], 14, 185);
    amb.setBanner(
      { text: 'CLEAR!', sub: '+50', x: from[0], y: from[1], t: 0, dur: 0.8, col: '#ffe066', big: false },
      false,
    );
  },
  milestone: (ev) => {
    if (ev.kind !== 'milestone') return;
    const pt = centerOf('[data-run-bar]') ?? [vw / 2, vh * 0.16];
    amb.addRing(pt[0], pt[1], 130, '#ffd166');
    burstAt(pt[0], pt[1], 24, 260);
    amb.setBanner({
      text: `${ev.tier} TIER!`,
      sub: `+1 ${ev.booster.toUpperCase()}`,
      x: vw / 2,
      y: vh * 0.28,
      t: 0,
      dur: 1.15,
      col: '#ffd166',
      big: true,
    });
  },
  newBest: () => {
    burstAt(vw * 0.3, vh * 0.25, 28, 320);
    burstAt(vw * 0.7, vh * 0.25, 28, 320);
    amb.setBanner({
      text: 'NEW BEST!',
      sub: 'KEEP GOING!',
      x: vw / 2,
      y: vh * 0.32,
      t: 0,
      dur: 1.25,
      col: '#ffe066',
      big: true,
    });
  },
  waveClear: (ev) => {
    if (ev.kind !== 'waveClear') return;
    burstAt(vw * 0.28, vh * 0.42, 26, 310);
    burstAt(vw * 0.72, vh * 0.42, 26, 310);
    amb.setBanner({
      text: `WAVE ${ev.wave} CLEAR!`,
      sub: `+${ev.pts}`,
      x: vw / 2,
      y: vh * 0.42,
      t: 0,
      dur: 1.1,
      col: '#4ade80',
      big: true,
    });
  },
  fail: () => {
    flyers = [];
    slams = [];
    amb.clearBanners();
  },
};

export function emitCellSparkle(cellId: number): void {
  const pt = centerOf(`[data-cell="${cellId}"]`);
  if (!pt) return;
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI * 2 * i) / 6;
    amb.addTrailGlint(pt[0] + Math.cos(a) * 24, pt[1] + Math.sin(a) * 24);
  }
}

export function emitFx(events: readonly FxEvent[]): void {
  for (const ev of events) FX_EMIT[ev.kind]?.(ev);
}

function drawFlyersAndSlams(c: CanvasRenderingContext2D, dt: number): void {
  flyers = flyers.filter((f) => (f.t += dt) < f.dur);
  for (const f of flyers) {
    const u = Math.min(1, f.t / f.dur);
    const e = 1 - (1 - u) * (1 - u);
    const x = f.x0 + (f.x1 - f.x0) * e;
    const y = f.y0 + (f.y1 - f.y0) * e - Math.sin(u * Math.PI) * 70;
    const sz = f.sz * (1 + Math.sin(u * Math.PI) * 0.26);
    amb.addTrailGlint(x, y);
    if (f.img.naturalWidth > 0) c.drawImage(f.img, x - sz / 2, y - sz / 2, sz, sz);
  }
  slams = slams.filter((s) => (s.t += dt) < s.dur);
  for (const s of slams) {
    const u = Math.min(1, s.t / s.dur);
    const x = s.x0 + (s.tx - s.x0) * (u * u);
    const y = s.y0 + (s.ty - s.y0) * (u * u);
    const sz = 62 * (1 + Math.sin(u * Math.PI) * 0.35);
    c.globalAlpha = 1 - u * 0.6;
    if (s.img.naturalWidth > 0) c.drawImage(s.img, x - sz / 2, y - sz / 2, sz, sz);
  }
  c.globalAlpha = 1;
}

function drawSparks(c: CanvasRenderingContext2D, dt: number): void {
  sparks = sparks.filter((p) => (p.life -= dt) > 0);
  for (const p of sparks) {
    [p.x, p.y, p.vy, p.rot] = [p.x + p.vx * dt, p.y + p.vy * dt, p.vy + 520 * dt, p.rot + p.vr * dt];
    c.globalAlpha = Math.max(0, p.life / p.max);
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.rot);
    c.fillStyle = p.col;
    c.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
    c.restore();
  }
  c.globalAlpha = 1;
}

export function tickFx(dt: number): void {
  if (!ctx) return;
  ctx.clearRect(0, 0, vw, vh);
  amb.drawPetals(ctx, dt, vw, vh);
  amb.drawRings(ctx, dt);
  drawFlyersAndSlams(ctx, dt);
  amb.drawGlints(ctx, dt);
  drawSparks(ctx, dt);
  amb.drawBanners(ctx, dt);
}
