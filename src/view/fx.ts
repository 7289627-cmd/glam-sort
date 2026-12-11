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
type Pt = readonly [number, number];

const COLORS = ['#ff3b7f', '#ffd166', '#38bdf8', '#22d3ee', '#c084fc', '#4ade80'] as const;
const ICE_COLORS = ['#e0f7ff', '#7dd3fc', '#38bdf8', '#ffffff'] as const;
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

function centerOf(sel: string): Pt | null {
  const el = document.querySelector(sel);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}

function burstAt(pt: Pt, count: number, speed: number, palette: readonly string[] = COLORS): void {
  const [x, y] = pt;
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
      col: palette[i % palette.length] ?? '#ff3b7f',
      rot: i * 0.7,
      vr: (i % 2 === 0 ? 1 : -1) * 5.5,
    });
  }
}

function spawnSlams(slots: readonly number[], item: string, mid: Pt): void {
  const img = imgs.get(item);
  if (!img) return;
  for (const sl of slots) {
    const pt = centerOf(`[data-tray="${sl}"]`) ?? mid;
    slams.push({ img, x0: pt[0], y0: pt[1], tx: mid[0], ty: mid[1], t: 0, dur: 0.15 });
  }
}

function emitPop(ev: Extract<FxEvent, { kind: 'pop' }>): void {
  const mid: Pt = centerOf(`[data-tray="${ev.slots[1] ?? 1}"]`) ?? [vw / 2, vh * 0.78];
  spawnSlams(ev.slots, ev.item, mid);
  const col = ev.combo >= 2 ? '#ffd166' : '#ff5e96';
  amb.addRing(mid[0], mid[1], ev.combo >= 2 ? 150 : 105, col);
  burstAt(mid, ev.combo >= 2 ? 30 : 20, ev.combo >= 2 ? 320 : 235);
  const text = CALLOUTS[Math.min(CALLOUTS.length - 1, Math.max(0, ev.combo - 1))] ?? 'NICE!';
  amb.setBanner({ text, sub: `+${ev.pts}`, x: mid[0], y: mid[1] - 34, t: 0, dur: 0.92, col, big: ev.combo >= 2 });
}

function emitTileBursts(uids: readonly number[], ringCol: string, palette: readonly string[]): void {
  for (const uid of uids) {
    const pt = centerOf(`[data-tile="${uid}"]`);
    if (!pt) continue;
    amb.addRing(pt[0], pt[1], 92, ringCol);
    burstAt(pt, 12, 195, palette);
  }
}

function bigBanner(text: string, sub: string, yPct: number, col: string): void {
  amb.setBanner({ text, sub, x: vw / 2, y: vh * yPct, t: 0, dur: 1.18, col, big: true });
}

const FX_EMIT: Readonly<Partial<Record<FxEvent['kind'], (ev: FxEvent) => void>>> = {
  fly: (ev) => {
    if (ev.kind !== 'fly') return;
    const a = centerOf(`[data-tile="${ev.fromUid}"]`);
    const b = centerOf(`[data-tray="${ev.toSlot}"]`);
    const img = imgs.get(ev.item);
    if (a && b && img) flyers.push({ img, x0: a[0], y0: a[1], x1: b[0], y1: b[1], t: 0, dur: 0.2, sz: 74 });
  },
  pop: (ev) => {
    if (ev.kind === 'pop') emitPop(ev);
  },
  iceShatter: (ev) => {
    if (ev.kind === 'iceShatter') emitTileBursts(ev.tileUids, '#7dd3fc', ICE_COLORS);
  },
  mysteryReveal: (ev) => {
    if (ev.kind === 'mysteryReveal') emitTileBursts(ev.tileUids, '#ffd166', COLORS);
  },
  milestone: (ev) => {
    if (ev.kind !== 'milestone') return;
    const pt: Pt = centerOf('[data-run-bar]') ?? [vw / 2, vh * 0.16];
    amb.addRing(pt[0], pt[1], 130, '#ffd166');
    burstAt(pt, 24, 260);
    bigBanner(`${ev.tier} TIER!`, `+1 ${ev.booster.toUpperCase()}`, 0.28, '#ffd166');
  },
  newBest: () => {
    burstAt([vw * 0.3, vh * 0.25], 28, 320);
    burstAt([vw * 0.7, vh * 0.25], 28, 320);
    bigBanner('NEW BEST!', 'KEEP GOING!', 0.32, '#ffe066');
  },
  waveClear: (ev) => {
    if (ev.kind !== 'waveClear') return;
    burstAt([vw * 0.28, vh * 0.42], 26, 310);
    burstAt([vw * 0.72, vh * 0.42], 26, 310);
    bigBanner(`STAGE ${ev.wave} CLEAR!`, `+${ev.pts} · +${ev.stars}★`, 0.42, '#4ade80');
  },
  fail: () => {
    flyers = [];
    slams = [];
    amb.clearBanners();
  },
};

export function emitTileSparkle(tileUid: number): void {
  const pt = centerOf(`[data-tile="${tileUid}"]`);
  if (!pt) return;
  amb.addTrailGlint(pt[0] - 14, pt[1] - 16);
  amb.addTrailGlint(pt[0] + 16, pt[1] - 8);
}
export function emitUpgradeFx(stationId: string, tier: number, booster: string): void {
  const pt: Pt = centerOf(`[data-station="${stationId}"]`) ?? [vw / 2, vh * 0.48];
  amb.addRing(pt[0], pt[1], 145, '#ffd166');
  burstAt(pt, 32, 310);
  bigBanner(`TIER ${tier} UPGRADE!`, `+1 ${booster.toUpperCase()}`, 0.24, '#ffd166');
}
export function emitFx(events: readonly FxEvent[]): void {
  for (const ev of events) FX_EMIT[ev.kind]?.(ev);
}

function drawTileCard(c: CanvasRenderingContext2D, img: HTMLImageElement, [x, y]: Pt, sz: number): void {
  const h = sz / 2;
  c.fillStyle = '#d4a3b8';
  c.beginPath();
  c.roundRect(x - h, y - h + 5, sz, sz, 11);
  c.fill();
  [c.fillStyle, c.strokeStyle, c.lineWidth] = ['#fff9f5', '#ffd6e6', 2];
  c.beginPath();
  c.roundRect(x - h, y - h, sz, sz, 11);
  c.fill();
  c.stroke();
  if (img.naturalWidth > 0) c.drawImage(img, x - h * 0.82, y - h * 0.82, sz * 0.82, sz * 0.82);
}

function drawFlyersAndSlams(c: CanvasRenderingContext2D, dt: number): void {
  flyers = flyers.filter((f) => (f.t += dt) < f.dur);
  for (const f of flyers) {
    const u = Math.min(1, f.t / f.dur);
    const e = 1 - (1 - u) * (1 - u);
    const pt: Pt = [f.x0 + (f.x1 - f.x0) * e, f.y0 + (f.y1 - f.y0) * e - Math.sin(u * Math.PI) * 76];
    amb.addTrailGlint(pt[0], pt[1]);
    drawTileCard(c, f.img, pt, f.sz * (1 + Math.sin(u * Math.PI) * 0.22));
  }
  slams = slams.filter((s) => (s.t += dt) < s.dur);
  for (const s of slams) {
    const u = Math.min(1, s.t / s.dur);
    c.globalAlpha = 1 - u * 0.55;
    drawTileCard(
      c,
      s.img,
      [s.x0 + (s.tx - s.x0) * (u * u), s.y0 + (s.ty - s.y0) * (u * u)],
      60 * (1 + Math.sin(u * Math.PI) * 0.34),
    );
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
