import { WORLD_H, WORLD_W, type ViewState } from './projection';

export class DioramaCamera {
  public cx = WORLD_W * 0.5;
  public cy = WORLD_H * 0.5;
  public zoom = 0.5;
  public minZoom = 0.35;
  public maxZoom = 2.0;

  public vx = 0;
  public vy = 0;

  public tx = 0;
  public ty = 0;
  private targetTx = 0;
  private targetTy = 0;
  private idleTime = 0;

  public vw = 1280;
  public vh = 720;
  public topInset = 56;
  public bottomInset = 96;
  public rightInset = 0;

  public shakeAmp = 0;
  public shakeTime = 0;
  public introProgress = 1; // 0..1 perspective tilt glide
  public mirrorX = false;

  public forceZeroTilt = false;
  public reducedMotion = false;
  public parallaxAmp = 10;

  private tweenTarget: {
    startCx: number;
    startCy: number;
    startZoom: number;
    cx: number;
    cy: number;
    zoom: number;
    t: number;
    dur: number;
  } | null = null;

  public resize(vw: number, vh: number, isMobilePortrait: boolean): void {
    this.vw = Math.max(320, vw);
    this.vh = Math.max(320, vh);
    this.topInset = isMobilePortrait ? 56 : 60;
    this.bottomInset = isMobilePortrait ? 148 : 88;
    this.rightInset = isMobilePortrait ? 0 : 0;
    this.parallaxAmp = isMobilePortrait ? 7 : 10;

    const availW = Math.max(200, this.vw - this.rightInset);
    const availH = Math.max(200, this.vh - this.topInset - this.bottomInset);

    if (isMobilePortrait) {
      // Portrait fits diorama height so player pans smoothly across ~2 screens
      this.minZoom = Math.max(0.28, (availH / WORLD_H) * 1.02);
    } else {
      // Landscape fits entire diorama comfortably with gentle margin
      this.minZoom = Math.min(availW / WORLD_W, availH / WORLD_H) * 0.98;
    }
    this.maxZoom = Math.min(Math.max(this.minZoom * 4.2, 1.35), 2.2);
    this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.zoom));
    this.clampPosition();
  }

  public resetForCase(playIntro = true): void {
    this.tweenTarget = null;
    this.vx = 0;
    this.vy = 0;
    this.zoom = this.minZoom;
    this.cx = WORLD_W * 0.5;
    this.cy = WORLD_H * 0.5;
    this.introProgress = playIntro && !this.reducedMotion ? 0 : 1;
    this.clampPosition();
  }

  public skipIntro(): void {
    this.introProgress = 1;
  }

  public panByScreenDelta(dx: number, dy: number): void {
    this.tweenTarget = null;
    this.idleTime = 0;
    const sign = this.mirrorX ? -1 : 1;
    this.cx -= (dx / this.zoom) * sign;
    this.cy -= dy / this.zoom;
    this.clampPosition();
  }

  public setPanVelocity(screenVx: number, screenVy: number): void {
    const sign = this.mirrorX ? -1 : 1;
    this.vx = -(screenVx / this.zoom) * sign;
    this.vy = -(screenVy / this.zoom);
  }

  public zoomAtScreen(factor: number, sx: number, sy: number): void {
    this.tweenTarget = null;
    this.idleTime = 0;
    const oldZoom = this.zoom;
    const nextZoom = Math.max(this.minZoom, Math.min(this.maxZoom, oldZoom * factor));
    if (Math.abs(nextZoom - oldZoom) < 1e-5) return;

    const sign = this.mirrorX ? -1 : 1;
    const wx = this.cx + ((sx - this.vw * 0.5) / oldZoom) * sign;
    const wy = this.cy + (sy - this.vh * 0.5) / oldZoom;

    this.zoom = nextZoom;
    this.cx = wx - ((sx - this.vw * 0.5) / nextZoom) * sign;
    this.cy = wy - (sy - this.vh * 0.5) / nextZoom;
    this.clampPosition();
  }

  public focusWorld(wx: number, wy: number, targetZoom?: number, dur = 0.55): void {
    const z = targetZoom ? Math.max(this.minZoom, Math.min(this.maxZoom, targetZoom)) : this.zoom;
    if (dur <= 0 || this.reducedMotion) {
      this.cx = wx;
      this.cy = wy;
      this.zoom = z;
      this.tweenTarget = null;
      this.clampPosition();
      return;
    }
    this.tweenTarget = {
      startCx: this.cx,
      startCy: this.cy,
      startZoom: this.zoom,
      cx: wx,
      cy: wy,
      zoom: z,
      t: 0,
      dur,
    };
    this.vx = 0;
    this.vy = 0;
  }

  public triggerShake(amp = 6, dur = 0.22): void {
    if (this.reducedMotion) return;
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, dur);
  }

  public setPointerNormalized(nx: number, ny: number): void {
    this.idleTime = 0;
    this.targetTx = Math.max(-1, Math.min(1, nx * 0.65));
    this.targetTy = Math.max(-1, Math.min(1, ny * 0.65));
  }

  public clampPosition(): void {
    const halfVisW = (this.vw * 0.5) / this.zoom;
    const halfVisH = ((this.vh - this.topInset - this.bottomInset) * 0.5) / this.zoom;
    const padX = 80;
    const padY = 60;

    if (halfVisW * 2 >= WORLD_W) {
      this.cx = WORLD_W * 0.5;
    } else {
      const minX = halfVisW - padX;
      const maxX = WORLD_W - halfVisW + padX;
      this.cx = Math.max(minX, Math.min(maxX, this.cx));
    }

    const offsetCenterY = ((this.bottomInset - this.topInset) * 0.5) / this.zoom;
    if (halfVisH * 2 >= WORLD_H) {
      this.cy = WORLD_H * 0.5 + offsetCenterY;
    } else {
      const minY = halfVisH - padY + offsetCenterY;
      const maxY = WORLD_H - halfVisH + padY + offsetCenterY;
      this.cy = Math.max(minY, Math.min(maxY, this.cy));
    }
  }

  public update(dt: number, totalTime: number): void {
    if (this.introProgress < 1) {
      this.introProgress = Math.min(1, this.introProgress + dt / 1.45);
    }

    if (this.tweenTarget) {
      this.tweenTarget.t += dt;
      const u = Math.min(1, this.tweenTarget.t / this.tweenTarget.dur);
      const ease = 1 - Math.pow(1 - u, 3);
      this.cx = this.tweenTarget.startCx + (this.tweenTarget.cx - this.tweenTarget.startCx) * ease;
      this.cy = this.tweenTarget.startCy + (this.tweenTarget.cy - this.tweenTarget.startCy) * ease;
      this.zoom = this.tweenTarget.startZoom + (this.tweenTarget.zoom - this.tweenTarget.startZoom) * ease;
      this.clampPosition();
      if (u >= 1) this.tweenTarget = null;
    } else if (Math.abs(this.vx) > 0.5 || Math.abs(this.vy) > 0.5) {
      this.cx += this.vx * dt;
      this.cy += this.vy * dt;
      const decay = Math.exp(-dt / 0.22);
      this.vx *= decay;
      this.vy *= decay;
      this.clampPosition();
    } else {
      this.vx = 0;
      this.vy = 0;
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime <= 0) this.shakeAmp = 0;
    }

    if (this.forceZeroTilt || this.reducedMotion) {
      this.tx = 0;
      this.ty = 0;
    } else {
      this.idleTime += dt;
      let goalX = this.targetTx;
      let goalY = this.targetTy;
      if (this.idleTime > 3.0) {
        goalX = Math.sin(totalTime * 0.44) * 0.28;
        goalY = Math.cos(totalTime * 0.31) * 0.22;
      }
      // Pan-velocity tilt gives mobile touch drag tangible 2.5D depth
      goalX = Math.max(-1, Math.min(1, goalX + Math.max(-0.45, Math.min(0.45, this.vx * 0.0005))));
      goalY = Math.max(-1, Math.min(1, goalY + Math.max(-0.45, Math.min(0.45, this.vy * 0.0005))));

      const alpha = 1 - Math.exp(-dt * 6.5);
      this.tx += (goalX - this.tx) * alpha;
      this.ty += (goalY - this.ty) * alpha;
    }
  }

  public getView(totalTime: number, allowDepthParallax = true): ViewState {
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0 && this.shakeAmp > 0) {
      shakeX = (Math.sin(totalTime * 95) * this.shakeAmp) / this.zoom;
      shakeY = (Math.cos(totalTime * 112) * this.shakeAmp) / this.zoom;
    }
    return {
      cx: this.cx + shakeX,
      cy: this.cy + shakeY,
      zoom: this.zoom,
      vw: this.vw,
      vh: this.vh,
      tx: this.forceZeroTilt ? 0 : this.tx,
      ty: this.forceZeroTilt ? 0 : this.ty,
      amp: allowDepthParallax && !this.forceZeroTilt && !this.reducedMotion ? this.parallaxAmp : 0,
      focus: 0.5,
      mirrorX: this.mirrorX,
    };
  }
}
