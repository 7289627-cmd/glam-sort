export interface LoadedSprite {
  img: HTMLImageElement;
  w: number;
  h: number;
  maskW: number;
  maskH: number;
  alphaMask: Uint8Array; // 1 = opaque hit pixel, 0 = transparent
}

export class AssetStore {
  private sprites = new Map<string, LoadedSprite>();
  private plates = new Map<string, HTMLImageElement>();
  private inflight = new Map<string, Promise<unknown>>();

  public getSprite(relPath: string): LoadedSprite | undefined {
    return this.sprites.get(relPath);
  }

  public getPlate(relPath: string): HTMLImageElement | undefined {
    return this.plates.get(relPath);
  }

  public async loadPlate(relPath: string): Promise<HTMLImageElement | null> {
    if (this.plates.has(relPath)) return this.plates.get(relPath)!;
    const key = `plate:${relPath}`;
    if (this.inflight.has(key)) return (await this.inflight.get(key)) as HTMLImageElement | null;

    const p = new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.plates.set(relPath, img);
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = `./${relPath}`;
    });
    this.inflight.set(key, p);
    const res = await p;
    this.inflight.delete(key);
    return res;
  }

  public async loadSprite(relPath: string): Promise<LoadedSprite | null> {
    if (this.sprites.has(relPath)) return this.sprites.get(relPath)!;
    const key = `spr:${relPath}`;
    if (this.inflight.has(key)) return (await this.inflight.get(key)) as LoadedSprite | null;

    const p = new Promise<LoadedSprite | null>((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        const maskW = Math.min(96, Math.max(16, Math.round(img.naturalWidth * 0.35)));
        const maskH = Math.min(96, Math.max(16, Math.round(img.naturalHeight * 0.35)));
        const alphaMask = new Uint8Array(maskW * maskH);
        try {
          const c = document.createElement('canvas');
          c.width = maskW;
          c.height = maskH;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(img, 0, 0, maskW, maskH);
            const data = ctx.getImageData(0, 0, maskW, maskH).data;
            for (let i = 0; i < maskW * maskH; i++) {
              alphaMask[i] = data[i * 4 + 3] > 28 ? 1 : 0;
            }
          } else {
            alphaMask.fill(1);
          }
        } catch {
          alphaMask.fill(1);
        }
        const loaded: LoadedSprite = {
          img,
          w: img.naturalWidth || 128,
          h: img.naturalHeight || 128,
          maskW,
          maskH,
          alphaMask,
        };
        this.sprites.set(relPath, loaded);
        resolve(loaded);
      };
      img.onerror = () => resolve(null);
      img.src = `./${relPath}`;
    });
    this.inflight.set(key, p);
    const res = await p;
    this.inflight.delete(key);
    return res;
  }

  public sampleAlpha(spr: LoadedSprite, u: number, v: number): boolean {
    const mx = Math.max(0, Math.min(spr.maskW - 1, Math.floor(u * spr.maskW)));
    const my = Math.max(0, Math.min(spr.maskH - 1, Math.floor(v * spr.maskH)));
    return spr.alphaMask[my * spr.maskW + mx] === 1;
  }
}
