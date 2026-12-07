import {
  WORLD_H,
  WORLD_W,
  computeSpriteScreenTransform,
  toScreen,
  type ViewState,
} from '../projection';
import type { AssetStore } from '../assets';
import type { CaseDef, ClueDef } from '../../content/types';
import type { InteractiveEntity } from '../../scene/hitTest';
import { WebGL2PlateRenderer } from './glPlate';

export interface RenderFXState {
  time: number;
  introProgress: number;
  uvActive: boolean;
  uvX: number;
  uvY: number;
  uvRadius: number;
  loupeActive: boolean;
  loupeX: number;
  loupeY: number;
  loupeRadius: number;
  loupeZoom: number;
  loupeGlint: boolean;
  freezeTimer: number;
  herringTimer: number;
  biscuitHint: { x: number; y: number; radius: number; timer: number } | null;
  lightsOut: boolean;
  discoFever: boolean;
  collarMode: boolean;
  collarTargetId?: string;
  collarSpotlight: boolean;
  tutorialPulseId?: string;
  dizzyTimer: number;
  showShadows: boolean;
  debugOverlay: boolean;
  customCursor?: { x: number; y: number; clicking: boolean } | null;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  depth: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export class DioramaRenderer {
  public readonly glCanvas: HTMLCanvasElement;
  public readonly fgCanvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  public readonly glPlate: WebGL2PlateRenderer;
  public readonly mode: 'webgl2' | 'c2d';

  private uvCanvas: HTMLCanvasElement;
  private uvCtx: CanvasRenderingContext2D;
  private dust: DustMote[] = [];
  private particles: BurstParticle[] = [];

  constructor(container: HTMLElement, forceC2d = false) {
    this.glCanvas = document.createElement('canvas');
    this.glCanvas.className = 'stage-canvas stage-canvas-gl';
    this.fgCanvas = document.createElement('canvas');
    this.fgCanvas.className = 'stage-canvas stage-canvas-fg';
    container.appendChild(this.glCanvas);
    container.appendChild(this.fgCanvas);

    this.glPlate = new WebGL2PlateRenderer(this.glCanvas, forceC2d);
    this.mode = this.glPlate.supported ? 'webgl2' : 'c2d';
    this.ctx = this.fgCanvas.getContext('2d')!;

    this.uvCanvas = document.createElement('canvas');
    this.uvCtx = this.uvCanvas.getContext('2d')!;

    // Seed 72 subtle atmospheric dust motes
    for (let i = 0; i < 72; i++) {
      this.dust.push({
        x: ((i * 397) % WORLD_W),
        y: ((i * 251) % WORLD_H),
        r: 1.5 + (i % 4) * 0.9,
        vx: 4 + (i % 5) * 2.2,
        vy: -3 - (i % 3) * 1.8,
        phase: i * 0.7,
        depth: 0.25 + (i % 6) * 0.12,
      });
    }
  }

  public spawnBurst(wx: number, wy: number, colors: string[], count = 18): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 90 + Math.random() * 220;
      this.particles.push({
        x: wx,
        y: wy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 70,
        color: colors[i % colors.length],
        size: 5 + Math.random() * 6,
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.85,
      });
    }
  }

  public stepParticles(dt: number): void {
    for (const d of this.dust) {
      d.x = (d.x + d.vx * dt + WORLD_W) % WORLD_W;
      d.y = (d.y + d.vy * dt + WORLD_H) % WORLD_H;
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 380 * dt;
    }
  }

  public render(
    view: ViewState,
    caseDef: CaseDef,
    entities: InteractiveEntity[],
    assets: AssetStore,
    fx: RenderFXState
  ): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(view.vw * dpr);
    const ch = Math.round(view.vh * dpr);
    if (this.fgCanvas.width !== cw || this.fgCanvas.height !== ch) {
      this.fgCanvas.width = cw;
      this.fgCanvas.height = ch;
    }

    const plate = assets.getPlate(caseDef.platePath) ?? null;
    const depth = caseDef.depthPath ? (assets.getPlate(caseDef.depthPath) ?? null) : null;

    if (this.mode === 'webgl2') {
      this.glPlate.setTextures(plate, depth);
      this.glPlate.render(
        view,
        dpr,
        fx.time,
        caseDef.lights,
        fx.introProgress,
        fx.discoFever ? 1 : 0
      );
    }

    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, view.vw, view.vh);

    // Canvas2D fallback draws the base plate directly
    if (this.mode === 'c2d') {
      this.drawPlate2D(ctx, view, plate);
    }

    // Draw entities sorted by foot y + depth
    this.drawEntities(ctx, view, entities, assets, fx, false);

    // Floating dust motes & burst sparkles
    this.drawAtmosphere(ctx, view, fx);

    // Say Cheese Freeze sepia polaroid frame
    if (fx.freezeTimer > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(218, 185, 130, 0.22)';
      ctx.fillRect(0, 0, view.vw, view.vh);
      ctx.strokeStyle = '#FFF8E7';
      ctx.lineWidth = 14;
      ctx.strokeRect(10, 10, view.vw - 20, view.vh - 20);
      ctx.restore();
    }

    // Lights Out Chaos Modifier
    if (fx.lightsOut && !fx.uvActive) {
      const grad = ctx.createRadialGradient(fx.uvX, fx.uvY, 55, fx.uvX, fx.uvY, Math.min(view.vw, view.vh) * 0.32);
      grad.addColorStop(0, 'rgba(12, 8, 24, 0)');
      grad.addColorStop(0.6, 'rgba(12, 8, 24, 0.45)');
      grad.addColorStop(1, 'rgba(10, 6, 20, 0.84)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, view.vw, view.vh);
    }

    // Disco Truth Lamp (UV Blacklight cone + fluorescent hidden clues & trails!)
    if (fx.uvActive) {
      this.drawUvOverlay(ctx, view, caseDef, entities, assets, fx);
    }

    // Biscuit, Fetch! sonar ring & fainted hound pointer
    if (fx.biscuitHint && fx.biscuitHint.timer > 0) {
      const p = toScreen(view, fx.biscuitHint.x, fx.biscuitHint.y, 0.5);
      const r = fx.biscuitHint.radius * view.zoom;
      const pulse = 0.86 + 0.14 * Math.sin(fx.time * 8);
      ctx.save();
      ctx.strokeStyle = '#FFC533';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 197, 51, 0.14)';
      ctx.fill();

      const biscuitSpr = assets.getSprite('shared/biscuit_fainted.webp');
      if (biscuitSpr) {
        const bw = 92;
        const bh = (biscuitSpr.h / biscuitSpr.w) * bw;
        ctx.drawImage(biscuitSpr.img, p.x - bw * 0.5, p.y + r * 0.45, bw, bh);
      }
      ctx.restore();
    }

    // Collar finale dramatic spotlight
    if (fx.collarMode) {
      ctx.save();
      ctx.fillStyle = 'rgba(14, 10, 26, 0.45)';
      ctx.fillRect(0, 0, view.vw, view.vh);
      if (fx.collarSpotlight && fx.collarTargetId) {
        const tgt = entities.find((e) => e.id === fx.collarTargetId);
        if (tgt) {
          const p = toScreen(view, tgt.x, tgt.y, tgt.depth);
          const g = ctx.createRadialGradient(p.x, p.y, 18, p.x, p.y, 125);
          g.addColorStop(0, 'rgba(255, 224, 102, 0.45)');
          g.addColorStop(1, 'rgba(255, 224, 102, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 125, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Optical Nosy Lens Magnifier (re-renders true full-res plate + sprites inside circular glass!)
    if (fx.loupeActive) {
      this.drawLoupe(ctx, view, plate, entities, assets, fx);
    }

    // Dizzy wobble ring on misclick spam
    if (fx.dizzyTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 197, 51, 0.85)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const a = fx.time * 7 + (i * Math.PI * 2) / 3;
        const bx = fx.loupeX + Math.cos(a) * 34;
        const by = fx.loupeY - 26 + Math.sin(a) * 14;
        ctx.fillStyle = '#FFC533';
        ctx.beginPath();
        ctx.arc(bx, by, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // QA Debug Overlay (bounding boxes + 44px tap disks + IDs)
    if (fx.debugOverlay) {
      this.drawDebugOverlay(ctx, view, entities);
    }

    // Capture-mode custom animated gloved pointer (no ugly OS cursor in hover videos!)
    if (fx.customCursor) {
      const { x, y, clicking } = fx.customCursor;
      ctx.save();
      ctx.translate(x, y);
      const s = clicking ? 0.88 : 1.0;
      ctx.scale(s, s);
      ctx.fillStyle = '#FFC533';
      ctx.strokeStyle = '#2A1B3D';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(20, 14);
      ctx.lineTo(11, 17);
      ctx.lineTo(15, 28);
      ctx.lineTo(8, 30);
      ctx.lineTo(4, 19);
      ctx.lineTo(-2, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawPlate2D(ctx: CanvasRenderingContext2D, view: ViewState, plate: HTMLImageElement | null): void {
    const left = view.vw * 0.5 + (0 - view.cx) * view.zoom;
    const top = view.vh * 0.5 + (0 - view.cy) * view.zoom;
    const w = WORLD_W * view.zoom;
    const h = WORLD_H * view.zoom;
    if (plate) {
      ctx.save();
      if (view.mirrorX) {
        ctx.translate(left + w * 0.5, top + h * 0.5);
        ctx.scale(-1, 1);
        ctx.drawImage(plate, -w * 0.5, -h * 0.5, w, h);
      } else {
        ctx.drawImage(plate, left, top, w, h);
      }
      ctx.restore();
    } else {
      ctx.fillStyle = '#2B3A42';
      ctx.fillRect(left, top, w, h);
    }
  }

  private drawEntities(
    ctx: CanvasRenderingContext2D,
    view: ViewState,
    entities: InteractiveEntity[],
    assets: AssetStore,
    fx: RenderFXState,
    insideLoupe: boolean
  ): void {
    const sorted = [...entities].sort((a, b) => (a.y + a.depth * 200) - (b.y + b.depth * 200));

    for (const e of sorted) {
      if (e.hidden) continue;
      if (e.kind === 'clue' && e.found) continue;
      if (e.kind === 'gus' && e.found) continue;
      if (e.kind === 'clue' && e.tool === 'uv') continue; // UV clues render exclusively inside UV beam!

      const spr = assets.getSprite(e.spriteKey);
      const tr = computeSpriteScreenTransform(
        view,
        e.x,
        e.y,
        e.worldW,
        e.worldH,
        e.depth,
        e.rot,
        e.flipX,
        e.scaleMul
      );

      // Cull off-screen
      if (tr.cx + tr.w < -40 || tr.cx - tr.w > view.vw + 40 || tr.cy + tr.h < -40 || tr.cy - tr.h > view.vh + 40) {
        continue;
      }

      // Micro-animations for actors & Wild Gags (paused during Say Cheese Freeze!)
      let bobY = 0;
      let squashX = 1;
      let squashY = 1;
      let extraRot = 0;
      const animActive = fx.freezeTimer <= 0;

      if (animActive && (e.kind === 'suspect' || e.kind === 'gag' || e.kind === 'gus')) {
        const ph = fx.time * 2.6 + e.x * 0.01;
        bobY = Math.sin(ph) * 2.2 * view.zoom;
        squashY = 1 + Math.sin(ph) * 0.018;
        squashX = 1 - Math.sin(ph) * 0.012;
      }
      if (e.wobbleAmp > 0.002) {
        extraRot += Math.sin(e.wobblePhase) * e.wobbleAmp;
      }
      if (e.gagAnimTimer > 0) {
        const u = e.gagAnimTimer;
        if (e.gagAnimKind === 'spin' || e.gagAnimKind === 'flip') {
          extraRot += u * Math.PI * 4;
          bobY -= Math.sin(u * Math.PI) * 34 * view.zoom;
        } else {
          squashY *= 1 + Math.sin(u * 26) * 0.16;
          squashX *= 1 - Math.sin(u * 26) * 0.12;
          bobY -= Math.abs(Math.sin(u * 14)) * 18 * view.zoom;
        }
      }

      ctx.save();
      ctx.translate(tr.cx, tr.cy + bobY);

      // Grounded elliptical contact shadow (upper-left key light -> shadow down-right)
      if (fx.showShadows) {
        ctx.save();
        ctx.fillStyle = 'rgba(20, 12, 34, 0.34)';
        ctx.beginPath();
        ctx.ellipse(tr.w * 0.06, tr.h * 0.42, tr.w * 0.42, Math.max(4, tr.h * 0.14), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.rotate(tr.rot + extraRot);
      ctx.scale((tr.flipX ? -1 : 1) * squashX, squashY);

      if (spr) {
        ctx.drawImage(spr.img, -tr.w * 0.5, -tr.h * 0.5, tr.w, tr.h);
      } else {
        // Graybox deterministic shape fallback
        ctx.fillStyle = e.kind === 'clue' ? '#FFC533' : e.kind === 'decoy' ? '#FF5E7E' : '#4EE0C6';
        ctx.strokeStyle = '#2A1B3D';
        ctx.lineWidth = 3;
        ctx.fillRect(-tr.w * 0.5, -tr.h * 0.5, tr.w, tr.h);
        ctx.strokeRect(-tr.w * 0.5, -tr.h * 0.5, tr.w, tr.h);
      }

      // Herring Aid fish sticker on exposed red herrings
      if (fx.herringTimer > 0 && e.kind === 'decoy') {
        ctx.fillStyle = 'rgba(217, 43, 58, 0.92)';
        ctx.strokeStyle = '#FFF8E7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-34, -18, 68, 26, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFF8E7';
        ctx.font = 'bold 12px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🐟 DECOY', 0, -1);
      }

      // Tutorial pulsing beacon ring on Beat 1 / Beat 2 clue
      if (fx.tutorialPulseId && e.id === fx.tutorialPulseId && !insideLoupe) {
        const ringR = Math.max(tr.w, tr.h) * (0.68 + 0.12 * Math.sin(fx.time * 6));
        ctx.strokeStyle = '#FFC533';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Nosy Lens Tier 2/3 Detail Glint on clues inside loupe
      if (insideLoupe && fx.loupeGlint && e.kind === 'clue') {
        ctx.strokeStyle = 'rgba(255, 197, 51, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(tr.w, tr.h) * 0.58, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  private drawAtmosphere(ctx: CanvasRenderingContext2D, view: ViewState, fx: RenderFXState): void {
    ctx.save();
    for (const d of this.dust) {
      const p = toScreen(view, d.x, d.y, d.depth);
      if (p.x < 0 || p.x > view.vw || p.y < 0 || p.y > view.vh) continue;
      const a = 0.16 + 0.18 * Math.sin(fx.time * 1.8 + d.phase);
      ctx.fillStyle = `rgba(255, 244, 212, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const pt of this.particles) {
      const p = toScreen(view, pt.x, pt.y, 0.7);
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, pt.size * view.zoom * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawUvOverlay(
    ctx: CanvasRenderingContext2D,
    view: ViewState,
    caseDef: CaseDef,
    entities: InteractiveEntity[],
    assets: AssetStore,
    fx: RenderFXState
  ): void {
    // Dim entire scene into moody blacklight violet
    ctx.save();
    ctx.fillStyle = 'rgba(22, 8, 48, 0.66)';
    ctx.fillRect(0, 0, view.vw, view.vh);

    // Clip to handheld UV cone + circle
    ctx.beginPath();
    ctx.arc(fx.uvX, fx.uvY, fx.uvRadius, 0, Math.PI * 2);
    ctx.clip();

    // Soft violet fluorescent pool
    const g = ctx.createRadialGradient(fx.uvX, fx.uvY, fx.uvRadius * 0.1, fx.uvX, fx.uvY, fx.uvRadius);
    g.addColorStop(0, 'rgba(138, 66, 255, 0.34)');
    g.addColorStop(0.8, 'rgba(90, 32, 180, 0.22)');
    g.addColorStop(1, 'rgba(30, 10, 68, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx.uvX - fx.uvRadius, fx.uvY - fx.uvRadius, fx.uvRadius * 2, fx.uvRadius * 2);

    // Render UV-only clues & fluorescent procedural marks ONLY inside beam!
    const uvClues = caseDef.clues.filter((c) => c.tool === 'uv');
    for (const c of uvClues) {
      const ent = entities.find((e) => e.id === c.id);
      if (!ent || ent.found || ent.hidden) continue;
      const tr = computeSpriteScreenTransform(view, ent.x, ent.y, ent.worldW, ent.worldH, ent.depth, ent.rot, ent.flipX, ent.scaleMul);
      this.drawUvMarkGraphic(ctx, view, c, tr, fx.time);
    }

    // Secret UV pigeon crown doodle in every scene (feeds the Gus twist!)
    const gusPos = caseDef.gusSpot?.placement ?? { x: 1600, y: 420 };
    const gp = toScreen(view, gusPos.x, gusPos.y + 90, 0.5);
    ctx.strokeStyle = '#B6FF3B';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#B6FF3B';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(gp.x - 14, gp.y);
    ctx.lineTo(gp.x - 10, gp.y - 12);
    ctx.lineTo(gp.x - 2, gp.y - 4);
    ctx.lineTo(gp.x + 2, gp.y - 14);
    ctx.lineTo(gp.x + 10, gp.y - 4);
    ctx.lineTo(gp.x + 14, gp.y - 12);
    ctx.lineTo(gp.x + 16, gp.y);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();

    // UV ring border
    ctx.save();
    ctx.strokeStyle = 'rgba(182, 255, 59, 0.72)';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#7A3BFF';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(fx.uvX, fx.uvY, fx.uvRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawUvMarkGraphic(
    ctx: CanvasRenderingContext2D,
    view: ViewState,
    clue: ClueDef,
    tr: { cx: number; cy: number; w: number; h: number },
    time: number
  ): void {
    const col = clue.uvMark?.color ?? '#B6FF3B';
    const pulse = 0.85 + 0.15 * Math.sin(time * 5.2);
    ctx.save();
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = 16;
    ctx.globalAlpha = pulse;
    ctx.translate(tr.cx, tr.cy);
    const s = Math.max(26, Math.min(tr.w, tr.h) * 0.5);
    const kind = clue.uvMark?.kind ?? 'footprints';

    if (kind === 'handprint') {
      ctx.beginPath();
      ctx.arc(0, s * 0.15, s * 0.34, 0, Math.PI * 2);
      ctx.fill();
      for (let f = -2; f <= 2; f++) {
        ctx.beginPath();
        ctx.roundRect(f * s * 0.17 - s * 0.06, -s * 0.58 + Math.abs(f) * s * 0.07, s * 0.12, s * 0.45, 4);
        ctx.fill();
      }
    } else if (kind === 'outline') {
      // Crouching human outline on wedding pavilion wall (Case 5 viral beat!)
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -s * 0.35, s * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, s * 0.5);
      ctx.quadraticCurveTo(-s * 0.35, -s * 0.05, 0, -s * 0.08);
      ctx.quadraticCurveTo(s * 0.38, -s * 0.05, s * 0.42, s * 0.5);
      ctx.closePath();
      ctx.stroke();
    } else if (kind === 'feather') {
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, s * 0.45);
      ctx.quadraticCurveTo(0, -s * 0.1, s * 0.55, -s * 0.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.58, s * 0.22, -Math.PI / 4, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 'sprinkles' || kind === 'ink' || kind === 'draft') {
      for (let i = 0; i < 9; i++) {
        const ox = ((i % 3) - 1) * s * 0.42;
        const oy = (Math.floor(i / 3) - 1) * s * 0.34;
        ctx.beginPath();
        ctx.arc(ox, oy, s * 0.13, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Glowing footprints / clamp frost marks
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.ellipse(i * s * 0.48, (i % 2 === 0 ? -1 : 1) * s * 0.15, s * 0.18, s * 0.3, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle pulsing target ring so UV clues read unmistakably once swept
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawLoupe(
    ctx: CanvasRenderingContext2D,
    view: ViewState,
    plate: HTMLImageElement | null,
    entities: InteractiveEntity[],
    assets: AssetStore,
    fx: RenderFXState
  ): void {
    const r = fx.loupeRadius;
    const lx = fx.loupeX;
    const ly = fx.loupeY;

    // World point directly under the loupe center
    const worldPt = {
      x: view.cx + ((lx - view.vw * 0.5) / view.zoom) * (view.mirrorX ? -1 : 1),
      y: view.cy + (ly - view.vh * 0.5) / view.zoom,
    };

    const magView: ViewState = {
      ...view,
      cx: worldPt.x,
      cy: worldPt.y,
      zoom: view.zoom * fx.loupeZoom,
      vw: view.vw,
      vh: view.vh,
      tx: 0,
      ty: 0,
      amp: 0,
    };

    ctx.save();
    // Brass handle extending down-right
    ctx.strokeStyle = '#8C5E2A';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx + r * 0.7, ly + r * 0.7);
    ctx.lineTo(lx + r * 1.38, ly + r * 1.38);
    ctx.stroke();
    ctx.strokeStyle = '#FFC533';
    ctx.lineWidth = 10;
    ctx.stroke();

    // Circular glass clip
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.clip();

    // Translate so magView center lands at (lx, ly)
    ctx.save();
    ctx.translate(lx - view.vw * 0.5, ly - view.vh * 0.5);
    this.drawPlate2D(ctx, magView, plate);
    this.drawEntities(ctx, magView, entities, assets, fx, true);
    ctx.restore();

    // Subtle glass tint + specular arc
    const glass = ctx.createRadialGradient(lx - r * 0.3, ly - r * 0.3, r * 0.1, lx, ly, r);
    glass.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    glass.addColorStop(0.78, 'rgba(255, 248, 231, 0.02)');
    glass.addColorStop(1, 'rgba(42, 27, 61, 0.28)');
    ctx.fillStyle = glass;
    ctx.fillRect(lx - r, ly - r, r * 2, r * 2);
    ctx.restore();

    // Pip's signature tomato-red & brass rim
    ctx.save();
    ctx.strokeStyle = '#2A1B3D';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#E03C31';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#FFC533';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(lx, ly, r - 4, 0, Math.PI * 2);
    ctx.stroke();

    // Specular curved highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(lx, ly, r - 14, -Math.PI * 0.82, -Math.PI * 0.52);
    ctx.stroke();
    ctx.restore();
  }

  private drawDebugOverlay(ctx: CanvasRenderingContext2D, view: ViewState, entities: InteractiveEntity[]): void {
    ctx.save();
    ctx.font = 'bold 11px monospace';
    for (const e of entities) {
      if (e.hidden) continue;
      const tr = computeSpriteScreenTransform(view, e.x, e.y, e.worldW, e.worldH, e.depth, e.rot, e.flipX, e.scaleMul);
      ctx.strokeStyle = e.kind === 'clue' ? '#00FF88' : e.kind === 'decoy' ? '#FF4466' : '#FFD700';
      ctx.lineWidth = 2;
      ctx.strokeRect(tr.cx - tr.w * 0.5, tr.cy - tr.h * 0.5, tr.w, tr.h);
      ctx.beginPath();
      ctx.arc(tr.cx, tr.cy, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#000';
      ctx.fillRect(tr.cx - 32, tr.cy - tr.h * 0.5 - 16, 68, 14);
      ctx.fillStyle = '#FFF';
      ctx.fillText(e.id, tr.cx - 30, tr.cy - tr.h * 0.5 - 5);
    }
    ctx.restore();
  }
}
