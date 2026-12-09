type Glint = { x: number; y: number; t: number; dur: number; sz: number; col: string };
type Petal = { x: number; y: number; vx: number; vy: number; sz: number; rot: number; vr: number; ph: number };

type Ring = { x: number; y: number; r: number; maxR: number; life: number; max: number; col: string };
type Banner = { text: string; sub: string; x: number; y: number; t: number; dur: number; col: string; big: boolean };

let glintTimer = 0;
let glints: Glint[] = [];
let rings: Ring[] = [];
let banners: Banner[] = [];
const petals: Petal[] = [];

export function addRing(x: number, y: number, maxR: number, col: string): void {
  rings.push({ x, y, r: 14, maxR, life: 0.38, max: 0.38, col });
}

export function setBanner(b: Banner, replace = true): void {
  banners = replace ? [b] : [...banners, b];
}

export function clearBanners(): void {
  banners = [];
}

export function drawBanners(c: CanvasRenderingContext2D, dt: number): void {
  banners = banners.filter((b) => (b.t += dt) < b.dur);
  c.textAlign = 'center';
  for (const b of banners) {
    const u = b.t / b.dur;
    const pop = u < 0.16 ? 0.5 + (u / 0.16) * 0.68 : 1.18 - Math.min(0.18, (u - 0.16) * 0.9);
    c.save();
    c.globalAlpha = u > 0.72 ? Math.max(0, (1 - u) / 0.28) : 1;
    c.translate(b.x, b.y - u * 54);
    c.scale(pop, pop);
    c.font = `900 ${b.big ? 30 : 22}px system-ui, -apple-system, sans-serif`;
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

export function drawRings(c: CanvasRenderingContext2D, dt: number): void {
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

export function seedPetals(vw: number, vh: number): void {
  if (petals.length > 0 || vw <= 0) return;
  for (let i = 0; i < 16; i += 1) {
    petals.push({
      x: (i / 16) * vw,
      y: ((i * 61) % 100) * 0.01 * vh,
      vx: 8 + (i % 3) * 6,
      vy: 14 + (i % 4) * 6,
      sz: 5 + (i % 4) * 2.2,
      rot: i * 0.8,
      vr: (i % 2 === 0 ? 1 : -1) * 0.9,
      ph: i * 1.3,
    });
  }
}

export function addTrailGlint(x: number, y: number): void {
  glints.push({ x, y, t: 0, dur: 0.26, sz: 8, col: '#ffe580' });
}

function spawnShelfGlint(): void {
  const btns = document.querySelectorAll('.item-btn img, .tray-slot.filled img');
  if (btns.length === 0) return;
  const pick = btns[Math.floor(Math.random() * btns.length)];
  if (!pick) return;
  const r = pick.getBoundingClientRect();
  if (r.width <= 0) return;
  glints.push({
    x: r.left + r.width * (0.24 + Math.random() * 0.52),
    y: r.top + r.height * (0.2 + Math.random() * 0.45),
    t: 0,
    dur: 0.72,
    sz: 9 + Math.random() * 8,
    col: Math.random() > 0.4 ? '#fffdf0' : '#ffe066',
  });
}

export function drawPetals(c: CanvasRenderingContext2D, dt: number, vw: number, vh: number): void {
  for (const p of petals) {
    p.ph += dt * 1.1;
    p.x += (p.vx * 0.65 + Math.sin(p.ph) * 10) * dt;
    p.y -= p.vy * 0.55 * dt;
    if (p.y < -20) [p.x, p.y] = [Math.random() * vw, vh + 16];
    if (p.x > vw + 20) p.x = -16;
    const pulse = 0.22 + 0.34 * (0.5 + 0.5 * Math.sin(p.ph * 1.4));
    const r = p.sz * 0.9;
    c.save();
    c.globalAlpha = pulse;
    c.fillStyle = p.sz > 8 ? '#ffe8a8' : '#fff8e2';
    c.beginPath();
    c.arc(p.x, p.y, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
}

export function drawGlints(c: CanvasRenderingContext2D, dt: number): void {
  glintTimer += dt;
  if (glintTimer >= 0.16) {
    glintTimer = 0;
    spawnShelfGlint();
  }
  glints = glints.filter((g) => (g.t += dt) < g.dur);
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const g of glints) {
    const s = Math.sin((g.t / g.dur) * Math.PI);
    const sz = g.sz * s;
    c.save();
    c.globalAlpha = s * 0.95;
    c.translate(g.x, g.y);
    c.rotate(g.t * 2.2);
    c.fillStyle = g.col;
    c.beginPath();
    c.moveTo(0, -sz);
    c.quadraticCurveTo(sz * 0.16, -sz * 0.16, sz, 0);
    c.quadraticCurveTo(sz * 0.16, sz * 0.16, 0, sz);
    c.quadraticCurveTo(-sz * 0.16, sz * 0.16, -sz, 0);
    c.quadraticCurveTo(-sz * 0.16, -sz * 0.16, 0, -sz);
    c.fill();
    c.restore();
  }
  c.restore();
}
