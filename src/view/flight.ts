import { addTrailGlint } from './ambient';
type Pt = readonly [number, number];
export type Flyer = {
  img: HTMLImageElement;
  sz: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  t: number;
  dur: number;
};

export function drawTileCard(c: CanvasRenderingContext2D, img: HTMLImageElement, [x, y]: Pt, sz: number): void {
  const h = sz / 2;
  c.fillStyle = '#d9866e';
  c.beginPath();
  c.roundRect(x - h, y - h + 5, sz, sz, 11);
  c.fill();
  [c.fillStyle, c.strokeStyle, c.lineWidth] = ['#fff9f5', '#ffce8a', 2];
  c.beginPath();
  c.roundRect(x - h, y - h, sz, sz, 11);
  c.fill();
  c.stroke();
  if (img.naturalWidth > 0) c.drawImage(img, x - h * 0.82, y - h * 0.82, sz * 0.82, sz * 0.82);
}

export function drawFlight(c: CanvasRenderingContext2D, f: Flyer, [x, y]: Pt, u: number): void {
  const lift = Math.sin(Math.PI * u);
  c.save();
  c.translate(x, y);
  c.rotate(Math.sign(f.x1 - f.x0) * lift * 0.23);
  c.scale(1 - lift * 0.12, 1);
  drawTileCard(c, f.img, [0, 0], f.sz * (1 + lift * 0.25 - u * 0.22));
  c.restore();
}
export function drawFoil(c: CanvasRenderingContext2D, r: number, angle: number): void {
  c.scale(1, 0.25 + 0.75 * Math.abs(Math.sin(angle)));
  c.beginPath();
  if (r > 6) {
    c.roundRect(-r, -r * 0.5, 2 * r, r, 1.5);
  } else {
    c.moveTo(0, -r * 1.5);
    for (let i = 0; i < 4; i += 1) {
      c.rotate(Math.PI / 2);
      c.quadraticCurveTo(-r * 0.2, -r * 0.2, 0, -r * 1.5);
    }
  }
  c.fill();
}
export function reduced(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function arc(dx: number, dy: number, ratio: number): Keyframe[] {
  const lift = Math.min(92, Math.max(24, Math.hypot(dx, dy) * 0.23));
  const frames: Keyframe[] = [
    { offset: 0, transform: `translate(${dx}px,${dy}px) scale(${ratio})` },
    { offset: 35 / 250, transform: `translate(${dx}px,${dy}px) scale(${ratio * 0.94})` },
  ];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const u = t * t * (3 - 2 * t);
    const arch = 4 * u * (1 - u);
    const x = dx * (1 - u),
      y = dy * (1 - u) - lift * arch;
    const size = ratio * 0.98 * (1 - u) + u;
    frames.push({
      offset: (36 + 179 * t) / 250,
      transform: `translate(${x}px,${y}px) rotate(${-Math.sign(dx) * 10 * arch}deg) scale(${size})`,
    });
  }
  return [
    ...frames,
    { offset: 0.9, transform: 'scale(1.08)' },
    { offset: 0.96, transform: 'scale(.96)' },
    { transform: 'none' },
  ];
}

export function launchCard(el: HTMLElement, src: DOMRect, well: Element | null): void {
  const dest = el.getBoundingClientRect();
  const face = el.firstElementChild;
  if (!face || dest.width === 0) return;
  const dx = src.left - dest.left + (src.width - dest.width) / 2;
  const dy = src.top - dest.top + (src.height - dest.height) / 2;
  const motion = face.animate(arc(dx, dy, src.width / dest.width), { duration: 250, id: 'flight' });
  trail(motion, el, src, dest);
  well?.animate(
    [
      { boxShadow: '0 0 0 #ffda7500' },
      { boxShadow: 'inset 0 0 18px #ffcf78,0 0 14px #ffc761' },
      { boxShadow: '0 0 0 #ffda7500' },
    ],
    { duration: 220, delay: 35 },
  );
}
function trail(motion: Animation, el: HTMLElement, src: DOMRect, dest: DOMRect): void {
  const dx = dest.left + dest.width / 2 - src.left - src.width / 2;
  const dy = dest.top + dest.height / 2 - src.top - src.height / 2;
  const lift = Math.min(92, Math.max(24, Math.hypot(dx, dy) * 0.23));
  let last = 35;
  const tick = (): void => {
    const ms = Number(motion.currentTime);
    if (!el.isConnected || motion.playState === 'idle' || ms >= 215 || reduced()) return;
    if (ms - last >= 26) {
      const t = (ms - 35) / 180;
      const u = t * t * (3 - 2 * t);
      addTrailGlint(src.left + src.width / 2 + dx * u, src.top + src.height / 2 + dy * u - 4 * lift * u * (1 - u));
      last = ms;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
