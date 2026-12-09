import { ITEMS } from '../core/types';
import type { FxEvent } from '../core/types';
import {
  addRing,
  addTrailGlint,
  clearBanners,
  drawBanners,
  drawGlints,
  drawPetals,
  drawRings,
  seedPetals,
  setBanner,
} from './ambient';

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
  img?: HTMLImageElement;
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

function loadImg(key: string, src: string): void {
  const im = new Image();
  im.src = src;
  imgs.set(key, im);
}

export function preloadItems(): void {
  for (const k of ITEMS) loadImg(k, `./items/${k}.webp`);
  for (const u of ['star', 'coin', 'fire', 'magnet']) loadImg(u, `./ui/${u}.webp`);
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
    seedPetals(vw, vh);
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
    const img = i % 4 === 0 ? imgs.get(i % 8 === 0 ? 'coin' : 'star') : undefined;
    sparks.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 125,
      life: 0.72,
      max: 0.72,
      r: img ? 15 : 5 + (i % 4) * 2.2,
      col: COLORS[i % COLORS.length] ?? '#ff3b7f',
      ...(img ? { img } : {}),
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
  addRing(mid[0], mid[1], ev.combo >= 2 ? 150 : 105, col);
  burstAt(mid[0], mid[1], ev.combo >= 2 ? 32 : 22, ev.combo >= 2 ? 325 : 240);
  const text = CALLOUTS[Math.min(CALLOUTS.length - 1, Math.max(0, ev.combo - 1))] ?? 'NICE!';
  setBanner({ text, sub: `+${ev.pts}`, x: mid[0], y: mid[1] - 34, t: 0, dur: 0.95, col, big: ev.combo >= 2 });
}

function emitCubbyClear(cubbyId: number): void {
  const from = centerOf(`[data-cubby-box="${cubbyId}"]`);
  const to = centerOf('[data-coins]');
  const coin = imgs.get('coin');
  if (!from) return;
  addRing(from[0], from[1], 110, '#ffd166');
  burstAt(from[0], from[1], 14, 190);
  if (to && coin) flyers.push({ img: coin, x0: from[0], y0: from[1], x1: to[0], y1: to[1], t: 0, dur: 0.48, sz: 34 });
  setBanner(
    { text: 'SHELF CLEAR!', sub: '+50', x: from[0], y: from[1], t: 0, dur: 0.85, col: '#ffe066', big: false },
    false,
  );
}

const FX_EMIT: Readonly<Partial<Record<FxEvent['kind'], (ev: FxEvent) => void>>> = {
  fly: (ev) => {
    if (ev.kind !== 'fly') return;
    const a = centerOf(`[data-cubby="${ev.fromCubby}"][data-slot="${ev.fromSlot}"]`);
    const b = centerOf(`[data-tray="${ev.toSlot}"]`);
    const img = imgs.get(ev.item);
    if (a && b && img) flyers.push({ img, x0: a[0], y0: a[1], x1: b[0], y1: b[1], t: 0, dur: 0.2, sz: 72 });
  },
  pop: (ev) => {
    if (ev.kind === 'pop') emitPop(ev);
  },
  cubbyClear: (ev) => {
    if (ev.kind === 'cubbyClear') emitCubbyClear(ev.cubbyId);
  },
  bonusMagnet: () => {
    const pt = centerOf('[data-arg="magnet"]') ?? [vw / 2, vh * 0.9];
    addRing(pt[0], pt[1], 95, '#ff5e96');
    burstAt(pt[0], pt[1], 18, 220);
    setBanner({ text: 'FREE MAGNET!', sub: '+1', x: pt[0], y: pt[1] - 44, t: 0, dur: 1.05, col: '#ff85b3', big: true });
  },
  boardClear: (ev) => {
    if (ev.kind !== 'boardClear') return;
    burstAt(vw * 0.3, vh * 0.4, 26, 320);
    burstAt(vw * 0.7, vh * 0.4, 26, 320);
    setBanner({
      text: 'BOARD CLEAR!',
      sub: `+${ev.pts}`,
      x: vw / 2,
      y: vh * 0.42,
      t: 0,
      dur: 1.15,
      col: '#ffd166',
      big: true,
    });
  },
  win: () => {
    flyers = [];
    clearBanners();
    burstAt(vw * 0.22, vh * 0.34, 30, 340);
    burstAt(vw * 0.78, vh * 0.34, 30, 340);
  },
};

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
    addTrailGlint(x, y);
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

export function tickFx(dt: number): void {
  if (!ctx) return;
  ctx.clearRect(0, 0, vw, vh);
  drawPetals(ctx, dt, vw, vh);
  drawRings(ctx, dt);
  drawFlyersAndSlams(ctx, dt);
  drawGlints(ctx, dt);
  drawSparks(ctx, dt);
  drawBanners(ctx, dt);
}
