import { MAG } from '../core/hunt';
import type { PlateFrame, PlateImgs, PlateRenderer } from './plateGl';

function drawCrop(ctx: CanvasRenderingContext2D, img: HTMLImageElement, v: PlateFrame['view']): void {
  const [iw, ih, cw, ch] = [img.naturalWidth, img.naturalHeight, ctx.canvas.width, ctx.canvas.height];
  ctx.drawImage(img, v.x0 * iw, v.y0 * ih, v.w * iw, v.h * ih, 0, 0, cw, ch);
}
function drawLens(ctx: CanvasRenderingContext2D, imgs: PlateImgs, f: PlateFrame): void {
  if (f.lens.kind === 'off') return;
  const [cw, ch] = [ctx.canvas.width, ctx.canvas.height];
  const [cx, cy] = [((f.lens.at.x - f.view.x0) / f.view.w) * cw, ((f.lens.at.y - f.view.y0) / f.view.h) * ch];
  const r = (f.lensR / f.view.w) * cw;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (f.lens.kind === 'loupe') {
    const img = imgs.plate;
    const sw = (f.lensR * 2 * img.naturalWidth) / MAG;
    const [sx, sy] = [f.lens.at.x * img.naturalWidth - sw / 2, f.lens.at.y * img.naturalHeight - sw / 2];
    ctx.drawImage(img, sx, sy, sw, sw, cx - r, cy - r, r * 2, r * 2);
  } else drawCrop(ctx, imgs.uv, f.view);
  ctx.restore();
}
export function createPlate2d(canvas: HTMLCanvasElement): PlateRenderer {
  const ctx = canvas.getContext('2d');
  let imgs: PlateImgs | null = null;
  return {
    kind: '2d',
    upload: (next) => (imgs = next),
    draw: (f) => {
      if (!ctx || !imgs) return;
      drawCrop(ctx, f.dark ? imgs.uv : imgs.plate, f.view);
      if (f.dark) {
        ctx.fillStyle = 'rgba(6,4,16,0.72)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      drawLens(ctx, imgs, f);
    },
    dispose: () => (imgs = null),
  };
}
