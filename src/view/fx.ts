import { ITEM_POOL } from '../core/levels';
import type { CgFxEvent } from '../core/cg-types';
import type { FxEvent, ItemKind } from '../core/types';
import { drawTileCard, drawFlight, drawFoil, reduced } from './flight';
import * as amb from './ambient';
import type { Flyer } from './flight';
import { itemSrc } from './season';
import { lineFor, quietWord } from './voice';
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
  shard: boolean;
  rot: number;
  vr: number;
};
type Pt = readonly [number, number];
const COLORS = ['#ff3b7f', '#ffd166', '#fff1af', '#54e6d6', '#ff95bd', '#ffffff'] as const;
const ICE_COLORS = ['#e0f7ff', '#7dd3fc', '#38bdf8', '#ffffff'] as const;
let cvs: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let vw = 0;
let vh = 0;
let flyers: Flyer[] = [];
let slams: Slam[] = [];
let sparks: Spark[] = [];
const imgs = new Map<string, HTMLImageElement>();
/** Resolves when these pictures can be drawn, or can't be had. */
export async function preloadItems(kinds: readonly ItemKind[] = ITEM_POOL): Promise<void> {
  const im = (k: ItemKind): HTMLImageElement => imgs.get(k) ?? Object.assign(new Image(), { src: itemSrc(k) });
  for (const k of kinds) imgs.set(k, im(k));
  await Promise.allSettled(kinds.map((k) => im(k).decode()));
}
export function mountFxCanvas(host: HTMLElement): void {
  cvs = document.createElement('canvas');
  cvs.className = 'fx-canvas';
  host.appendChild(cvs);
  ctx = cvs.getContext('2d');
  const fit = (): void => {
    if (!cvs || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio > 0 ? window.devicePixelRatio : 1);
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
      shard: palette === ICE_COLORS,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 125,
      life: 0.7,
      max: 0.7,
      r: 3 + (i % 4) * 1.6,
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
function impactPoint(slots: readonly number[]): Pt {
  return centerOf('[data-impact]') ?? centerOf(`[data-tray="${slots[1] ?? 1}"]`) ?? [vw / 2, vh * 0.78];
}
function emitPop(ev: Extract<FxEvent, { kind: 'pop' }>): void {
  const mid = impactPoint(ev.slots);
  if (!document.querySelector('.cg-root')) spawnSlams(ev.slots, ev.item, mid);
  const col = ev.combo >= 2 ? '#ffd166' : '#ff5e96';
  amb.addRing(mid[0], mid[1], ev.combo >= 2 ? 150 : 105, col);
  burstAt(mid, ev.combo >= 2 ? 22 : 16, ev.combo >= 2 ? 320 : 235);
  const text = lineFor(ev)?.text ?? quietWord(ev.combo);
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
type Words = readonly [text: string, sub: string];
/** The higher rank stays when two come together: a cleared stage, then a new best, then a gift. */
function bigBanner([text, sub]: Words, yPct: number, col: string, priority = 1): void {
  amb.setBanner({ text, sub, x: vw / 2, y: vh * yPct, t: 0, dur: 1.18, col, big: true, priority });
}
const FX_EMIT: Readonly<Partial<Record<FxEvent['kind'], (ev: FxEvent) => void>>> = {
  fly: (ev) => {
    if (ev.kind !== 'fly') return;
    const a = centerOf(`[data-tile="${ev.fromUid}"]`);
    const b = centerOf(`[data-tray="${ev.toSlot}"]`);
    const img = imgs.get(ev.item);
    const sz = Math.min(78, vw * 0.14, vh * 0.115);
    if (a && b && img) flyers.push({ img, x0: a[0], y0: a[1], x1: b[0], y1: b[1], t: 0, dur: 0.235, sz });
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
    const pt: Pt = centerOf('[data-cg-fever], [data-run-bar]') ?? [vw / 2, vh * 0.16];
    amb.addRing(pt[0], pt[1], 130, '#ffd166');
    burstAt(pt, 24, 260);
    bigBanner([`${ev.tier} TIER!`, `+1 ${ev.booster.toUpperCase()}`], 0.28, '#ffd166');
  },
  newBest: (ev) => {
    burstAt([vw * 0.3, vh * 0.25], 28, 320);
    burstAt([vw * 0.7, vh * 0.25], 28, 320);
    bigBanner([lineFor(ev)?.text ?? 'NEW BEST!', 'KEEP GOING!'], 0.32, '#ffe066', 2);
  },
  waveClear: (ev) => {
    if (ev.kind !== 'waveClear') return;
    burstAt([vw * 0.28, vh * 0.42], 26, 310);
    burstAt([vw * 0.72, vh * 0.42], 26, 310);
    bigBanner([lineFor(ev)?.text ?? 'GLAMOROUS!', `STAGE ${ev.wave} CLEAR · +${ev.stars}★`], 0.42, '#4ade80', 3);
  },
  fail: () => resetFx(),
};
export function emitTileSparkle(tileUid: number): void {
  const pt = centerOf(`[data-tile="${tileUid}"]`);
  if (!pt) return;
  amb.addTrailGlint(pt[0] - 14, pt[1] - 16);
  amb.addTrailGlint(pt[0] + 16, pt[1] - 8);
}
export function emitUpgradeFx(ev: Extract<CgFxEvent, { kind: 'upgrade' }>): void {
  const pt: Pt = centerOf(`[data-prize="${ev.stationId}"]`) ??
    centerOf(`[data-station="${ev.stationId}"]`) ?? [vw / 2, vh * 0.48];
  amb.addRing(pt[0], pt[1], 145, '#ffd166');
  burstAt(pt, 32, 310);
  // It rises while it fades, so it starts well under the top of the room.
  const room = document.querySelector('.cg-room-canvas')?.getBoundingClientRect().top ?? 0;
  const words = [lineFor(ev)?.text ?? 'TRÈS CHIC!', `+1 ${ev.booster.toUpperCase()}`] as const;
  bigBanner(words, Math.max(0.24, (room + 100) / vh), '#ffd166');
}
export function emitFx(events: readonly FxEvent[]): void {
  for (const ev of events) FX_EMIT[ev.kind]?.(ev);
}
function drawFlyersAndSlams(c: CanvasRenderingContext2D, dt: number): void {
  flyers = flyers.filter((f) => (f.t += dt) < f.dur);
  for (const f of flyers) {
    const u = Math.min(1, f.t / f.dur);
    const e = 1 - (1 - u) * (1 - u);
    const pt: Pt = [f.x0 + (f.x1 - f.x0) * e, f.y0 + (f.y1 - f.y0) * e - Math.sin(u * Math.PI) * 76];
    if (Math.floor(f.t * 45) !== Math.floor((f.t - dt) * 45)) amb.addTrailGlint(pt[0], pt[1]);
    drawFlight(c, f, pt, u);
  }
  slams = slams.filter((s) => (s.t += dt) < s.dur);
  for (const s of slams) {
    const u = Math.min(1, s.t / s.dur);
    c.globalAlpha = 1 - u * 0.55;
    if (Math.floor(s.t * 45) !== Math.floor((s.t - dt) * 45)) amb.addTrailGlint(s.x0 + (s.tx - s.x0) * u * u, s.y0);
    c.shadowBlur = 14;
    c.shadowColor = '#ffc241';
    drawTileCard(
      c,
      s.img,
      [s.x0 + (s.tx - s.x0) * (u * u), s.y0 + (s.ty - s.y0) * (u * u)],
      Math.min(60, vw * 0.115, vh * 0.09) * (1 + Math.sin(u * Math.PI) * 0.34),
    );
    c.shadowBlur = 0;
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
    if (p.shard) {
      c.globalAlpha *= 0.76;
      c.beginPath();
      c.moveTo(-p.r, -p.r);
      c.lineTo(p.r * 1.6, 0);
      c.lineTo(-p.r * 0.4, p.r * 2);
      c.closePath();
      c.fill();
      c.strokeStyle = '#fff';
      c.lineWidth = 1;
      c.stroke();
    } else drawFoil(c, p.r, p.rot);
    c.restore();
  }
  c.globalAlpha = 1;
}
function stopMotion(): void {
  [flyers, slams, sparks] = [[], [], []];
  amb.clearMotion();
}
export function resetFx(): void {
  stopMotion();
  amb.clearBanners();
}
export function tickFx(dt: number): void {
  if (!ctx) return;
  ctx.clearRect(0, 0, vw, vh);
  if (reduced()) {
    stopMotion();
    amb.drawBanners(ctx, dt, true);
    return;
  }
  amb.drawPetals(ctx, dt, vw, vh);
  amb.drawRings(ctx, dt);
  drawFlyersAndSlams(ctx, dt);
  amb.drawGlints(ctx, dt);
  drawSparks(ctx, dt);
  amb.drawBanners(ctx, dt);
}
