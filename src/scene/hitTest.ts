import {
  computeSpriteScreenTransform,
  screenToSpriteUV,
  type SpriteScreenTransform,
  type ViewState,
} from '../engine/projection';
import type { AssetStore } from '../engine/assets';
import type { ClueTool } from '../content/types';

export type EntityKind = 'clue' | 'decoy' | 'gag' | 'suspect' | 'gus';

export interface InteractiveEntity {
  id: string;
  kind: EntityKind;
  name: string;
  spriteKey: string;
  x: number;
  y: number;
  worldW: number;
  worldH: number;
  depth: number;
  rot: number;
  flipX: boolean;
  tool?: ClueTool;
  found: boolean;
  hidden?: boolean;
  scaleMul: number;
  wobblePhase: number;
  wobbleAmp: number;
  gagAnimTimer: number;
  gagAnimKind?: string;
}

export interface HitContext {
  view: ViewState;
  assets: AssetStore;
  entities: InteractiveEntity[];
  snapRadiusPx: number;
  uvActive: boolean;
  uvBeamX: number;
  uvBeamY: number;
  uvBeamRadius: number;
  loupeActive: boolean;
  loupeX: number;
  loupeY: number;
  loupeRadius: number;
  collarMode: boolean;
}

export interface HitResult {
  kind: 'exact' | 'snap' | 'miss';
  entity?: InteractiveEntity;
}

export function isPointInUvBeam(sx: number, sy: number, ctx: HitContext): boolean {
  if (!ctx.uvActive) return false;
  const dx = sx - ctx.uvBeamX;
  const dy = sy - ctx.uvBeamY;
  return dx * dx + dy * dy <= ctx.uvBeamRadius * ctx.uvBeamRadius * 1.15;
}

export function isEntityInteractive(e: InteractiveEntity, tr: SpriteScreenTransform, ctx: HitContext, sx: number, sy: number): boolean {
  if (e.hidden) return false;
  if (ctx.collarMode) {
    return e.kind === 'suspect';
  }
  if (e.kind === 'clue' && e.found) return false;
  if (e.kind === 'gus' && e.found) return false;
  if (e.kind === 'clue' && e.tool === 'uv') {
    return isPointInUvBeam(sx, sy, ctx) || isPointInUvBeam(tr.cx, tr.cy, ctx);
  }
  if (e.kind === 'clue' && e.tool === 'loupe') {
    const insideLoupe =
      ctx.loupeActive &&
      Math.hypot(tr.cx - ctx.loupeX, tr.cy - ctx.loupeY) <= ctx.loupeRadius * 1.15;
    const zoomedEnough = Math.max(tr.w, tr.h) >= 24;
    return insideLoupe || zoomedEnough;
  }
  return true;
}

export function computeEntityTransform(e: InteractiveEntity, view: ViewState): SpriteScreenTransform {
  return computeSpriteScreenTransform(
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
}

/** Exact alpha-mask hit pass first (top-most Z wins), then forgiving proximity snap for clues/gags/gus ONLY. */
export function hitTestScene(sx: number, sy: number, ctx: HitContext): HitResult {
  const ordered = [...ctx.entities].sort((a, b) => (b.y + b.depth * 200) - (a.y + a.depth * 200));

  // Pass 1: Exact alpha-channel hits
  for (const e of ordered) {
    const tr = computeEntityTransform(e, ctx.view);
    if (!isEntityInteractive(e, tr, ctx, sx, sy)) continue;
    const uv = screenToSpriteUV(sx, sy, tr);
    if (!uv) continue;
    const spr = ctx.assets.getSprite(e.spriteKey);
    if (!spr || ctx.assets.sampleAlpha(spr, uv.u, uv.v)) {
      return { kind: 'exact', entity: e };
    }
  }

  // Pass 2: Forgiving snap disk (never snaps onto red-herring decoys so near-misses aren't punished!)
  let best: InteractiveEntity | null = null;
  let bestDist = ctx.snapRadiusPx;
  for (const e of ordered) {
    if (e.kind === 'decoy') continue;
    const tr = computeEntityTransform(e, ctx.view);
    if (!isEntityInteractive(e, tr, ctx, sx, sy)) continue;
    // Distance to sprite screen AABB
    const halfW = tr.w * 0.5;
    const halfH = tr.h * 0.5;
    const dx = Math.max(0, Math.abs(sx - tr.cx) - halfW);
    const dy = Math.max(0, Math.abs(sy - tr.cy) - halfH);
    const dist = Math.hypot(dx, dy);
    if (dist < bestDist) {
      bestDist = dist;
      best = e;
    }
  }

  if (best) return { kind: 'snap', entity: best };
  return { kind: 'miss' };
}
