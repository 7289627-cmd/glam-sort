import { MAG } from '../core/hunt';
import type { PlateFrame, PlateImgs, PlateRenderer } from './plateGl';

const drawCrop = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, v: PlateFrame['view']): void =>
  ctx.drawImage(
    img,
    v.x0 * img.naturalWidth,
    v.y0 * img.naturalHeight,
    v.w * img.naturalWidth,
    v.h * img.naturalHeight,
    0,
    0,
    ctx.canvas.width,
    ctx.canvas.height,
  );

function drawLens(ctx: CanvasRenderingContext2D, imgs: PlateImgs, f: PlateFrame): void {
  if (f.lens.kind === 'off') return;
  const [cw, ch] = [ctx.canvas.width, ctx.canvas.height];
  const [cx, cy, r] = [
    ((f.lens.at.x - f.view.x0) / f.view.w) * cw,
    ((f.lens.at.y - f.view.y0) / f.view.h) * ch,
    (f.lensR / f.view.w) * cw,
  ];
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (f.lens.kind === 'loupe') {
    const img = imgs.plate;
    const sw = (f.lensR * 2 * img.naturalWidth) / MAG;
    ctx.drawImage(
      img,
      f.lens.at.x * img.naturalWidth - sw / 2,
      f.lens.at.y * img.naturalHeight - sw / 2,
      sw,
      sw,
      cx - r,
      cy - r,
      r * 2,
      r * 2,
    );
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
