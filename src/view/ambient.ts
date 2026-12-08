type Glint = { x: number; y: number; t: number; dur: number; sz: number; col: string };
type Petal = { x: number; y: number; vx: number; vy: number; sz: number; rot: number; vr: number; ph: number };

let glintTimer = 0;
let glints: Glint[] = [];
const petals: Petal[] = [];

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
    p.ph += dt * 1.4;
    p.x += (p.vx + Math.sin(p.ph) * 14) * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    if (p.y > vh + 20) [p.x, p.y] = [Math.random() * vw, -16];
    if (p.x > vw + 20) p.x = -16;
    c.save();
    c.globalAlpha = 0.55;
    c.translate(p.x, p.y);
    c.rotate(p.rot);
    c.fillStyle = p.sz > 8 ? '#ffb3d9' : '#fff0c2';
    c.beginPath();
    c.ellipse(0, 0, p.sz, p.sz * 0.55, 0, 0, Math.PI * 2);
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
