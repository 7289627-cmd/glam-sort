import { WORLD_H, WORLD_W, type ViewState } from '../projection';
import type { LightPoolDef } from '../../content/types';

const VERT_SRC = `#version 300 es
precision highp float;
in vec2 aPos;
in vec2 aUv;
out vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uPlate;
uniform sampler2D uDepth;
uniform int uHasDepth;
uniform vec2 uTilt;
uniform vec2 uAmpUv;
uniform float uFocus;
uniform float uExposure;
uniform float uAspect;
uniform float uDisco;
uniform float uTime;
uniform int uLightN;
uniform vec4 uLight[8];
uniform vec3 uLightRGB[8];
out vec4 frag;

void main() {
  float d = uHasDepth == 1 ? texture(uDepth, vUv).r : (0.15 + 0.75 * vUv.y);
  vec2 uv = clamp(vUv - uTilt * uAmpUv * (d - uFocus), vec2(0.001), vec2(0.999));
  vec4 c = texture(uPlate, uv);
  vec3 col = c.rgb * uExposure;
  for (int i = 0; i < 8; i++) {
    if (i >= uLightN) break;
    vec2 diff = (uv - uLight[i].xy) * vec2(uAspect, 1.0);
    float k = 1.0 - smoothstep(0.0, uLight[i].z, length(diff));
    col += c.rgb * uLightRGB[i] * uLight[i].w * k * k;
  }
  if (uDisco > 0.01) {
    vec3 sweep = vec3(
      0.5 + 0.5 * sin(uTime * 2.1 + uv.x * 5.0),
      0.5 + 0.5 * sin(uTime * 2.7 + uv.y * 5.0 + 2.0),
      0.5 + 0.5 * sin(uTime * 1.9 + (uv.x + uv.y) * 4.0 + 4.0)
    );
    col = mix(col, col * (0.75 + 0.55 * sweep), uDisco * 0.45);
  }
  frag = vec4(col, c.a);
}
`;

export class WebGL2PlateRenderer {
  public readonly supported: boolean;
  private gl: WebGL2RenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private vbo: WebGLBuffer | null = null;
  private plateTex: WebGLTexture | null = null;
  private depthTex: WebGLTexture | null = null;
  private hasDepth = false;
  private loadedPlateSrc = '';
  private loadedDepthSrc = '';
  private locs: Record<string, WebGLUniformLocation | null> = {};

  constructor(canvas: HTMLCanvasElement, forceCanvas2d = false) {
    if (forceCanvas2d) {
      this.supported = false;
      return;
    }
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
    if (!gl) {
      this.supported = false;
      return;
    }
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      if (/swiftshader|llvmpipe|software/i.test(renderer)) {
        this.supported = false;
        return;
      }
      this.gl = gl;
      this.initPipeline(gl);
      this.supported = true;
    } catch {
      this.supported = false;
    }
  }

  private compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || 'shader compile error');
    }
    return sh;
  }

  private initPipeline(gl: WebGL2RenderingContext): void {
    const vs = this.compile(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = this.compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog) || 'program link error');
    }
    this.prog = prog;

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(24), gl.DYNAMIC_DRAW);

    const aPos = gl.getAttribLocation(prog, 'aPos');
    const aUv = gl.getAttribLocation(prog, 'aUv');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 16, 8);

    const names = [
      'uPlate', 'uDepth', 'uHasDepth', 'uTilt', 'uAmpUv', 'uFocus',
      'uExposure', 'uAspect', 'uDisco', 'uTime', 'uLightN', 'uLight', 'uLightRGB',
    ];
    for (const n of names) {
      this.locs[n] = gl.getUniformLocation(prog, n);
    }
  }

  private uploadTexture(img: HTMLImageElement, existing: WebGLTexture | null): WebGLTexture {
    const gl = this.gl!;
    const tex = existing ?? gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }

  public setTextures(plate: HTMLImageElement | null, depth: HTMLImageElement | null): void {
    if (!this.supported || !this.gl) return;
    if (plate && plate.src !== this.loadedPlateSrc) {
      this.plateTex = this.uploadTexture(plate, this.plateTex);
      this.loadedPlateSrc = plate.src;
    }
    if (depth && depth.src !== this.loadedDepthSrc) {
      this.depthTex = this.uploadTexture(depth, this.depthTex);
      this.loadedDepthSrc = depth.src;
      this.hasDepth = true;
    } else if (!depth) {
      this.hasDepth = false;
    }
  }

  public render(
    view: ViewState,
    dpr: number,
    time: number,
    lights: LightPoolDef[],
    introProgress: number,
    discoIntensity: number
  ): void {
    if (!this.supported || !this.gl || !this.prog || !this.plateTex) return;
    const gl = this.gl;
    const cw = Math.round(view.vw * dpr);
    const ch = Math.round(view.vh * dpr);
    if (gl.canvas.width !== cw || gl.canvas.height !== ch) {
      gl.canvas.width = cw;
      gl.canvas.height = ch;
    }
    gl.viewport(0, 0, cw, ch);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Plate screen bounds matching projection.ts at neutral focus depth
    const left = view.vw * 0.5 + (0 - view.cx) * view.zoom;
    const right = view.vw * 0.5 + (WORLD_W - view.cx) * view.zoom;
    const top = view.vh * 0.5 + (0 - view.cy) * view.zoom;
    const bottom = view.vh * 0.5 + (WORLD_H - view.cy) * view.zoom;

    // Gentle intro 3D perspective trapezoid settle (0 during gameplay)
    const tiltFactor = (1 - introProgress) * (1 - introProgress);
    const topInset = (right - left) * 0.08 * tiltFactor;

    const toNdcX = (sx: number) => (sx / view.vw) * 2 - 1;
    const toNdcY = (sy: number) => 1 - (sy / view.vh) * 2;

    const u0 = view.mirrorX ? 1 : 0;
    const u1 = view.mirrorX ? 0 : 1;

    const verts = new Float32Array([
      toNdcX(left + topInset), toNdcY(top), u0, 0,
      toNdcX(right - topInset), toNdcY(top), u1, 0,
      toNdcX(left), toNdcY(bottom), u0, 1,
      toNdcX(right - topInset), toNdcY(top), u1, 0,
      toNdcX(right), toNdcY(bottom), u1, 1,
      toNdcX(left), toNdcY(bottom), u0, 1,
    ]);

    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.plateTex);
    gl.uniform1i(this.locs.uPlate, 0);

    if (this.hasDepth && this.depthTex) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.depthTex);
      gl.uniform1i(this.locs.uDepth, 1);
      gl.uniform1i(this.locs.uHasDepth, 1);
    } else {
      gl.uniform1i(this.locs.uHasDepth, 0);
    }

    gl.uniform2f(this.locs.uTilt, view.tx, view.ty);
    gl.uniform2f(
      this.locs.uAmpUv,
      view.amp / Math.max(1, view.zoom * WORLD_W),
      view.amp / Math.max(1, view.zoom * WORLD_H)
    );
    gl.uniform1f(this.locs.uFocus, view.focus);
    gl.uniform1f(this.locs.uExposure, 0.99 + 0.02 * Math.sin(time * 0.9));
    gl.uniform1f(this.locs.uAspect, WORLD_W / WORLD_H);
    gl.uniform1f(this.locs.uDisco, discoIntensity);
    gl.uniform1f(this.locs.uTime, time);

    const n = Math.min(8, lights.length);
    gl.uniform1i(this.locs.uLightN, n);
    const lVec = new Float32Array(32);
    const lRgb = new Float32Array(24);
    for (let i = 0; i < n; i++) {
      const L = lights[i];
      let flick = 1;
      if (L.flicker === 'candle') flick = 0.88 + 0.14 * Math.sin(time * 11 + i * 2.1) * Math.cos(time * 7.3);
      else if (L.flicker === 'neon') flick = Math.sin(time * 23 + i) > -0.92 ? 1 : 0.65;
      else if (L.flicker === 'disco') flick = 0.8 + 0.35 * Math.sin(time * 4.5 + i * 1.5);
      lVec[i * 4 + 0] = L.x / WORLD_W;
      lVec[i * 4 + 1] = L.y / WORLD_H;
      lVec[i * 4 + 2] = L.radius;
      lVec[i * 4 + 3] = L.intensity * flick;
      lRgb[i * 3 + 0] = L.color[0];
      lRgb[i * 3 + 1] = L.color[1];
      lRgb[i * 3 + 2] = L.color[2];
    }
    gl.uniform4fv(this.locs.uLight, lVec);
    gl.uniform3fv(this.locs.uLightRGB, lRgb);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}
