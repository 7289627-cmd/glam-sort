import type { LensState, Light, Vec2 } from '../core/types';
import type { ViewRect } from './camera';

export type PlateImgs = Readonly<{ plate: HTMLImageElement; uv: HTMLImageElement; depth: HTMLImageElement }>;
export type PlateFrame = Readonly<{
  view: ViewRect;
  shift: Vec2;
  lens: LensState;
  lensR: number;
  dark: boolean;
  time: number;
  flash: number;
  lights: readonly Light[];
}>;
export type PlateRenderer = Readonly<{
  kind: 'gl' | '2d';
  upload: (imgs: PlateImgs) => void;
  draw: (f: PlateFrame) => void;
  dispose: () => void;
}>;

const VERT = `#version 300 es\nvoid main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.0-1.0,0.0,1.0);}`;
const FRAG = `#version 300 es\nprecision highp float;
uniform sampler2D uPlate,uUv,uDepth;uniform vec4 uView;uniform vec2 uRes,uShift;uniform vec3 uLens;uniform int uLensKind,uLights;uniform float uDark,uTime,uFlash;uniform vec4 uLight[6];uniform vec3 uLightRgb[6];out vec4 frag;
const float ASPECT=16.0/9.0,FOCUS=0.55,MAG=2.5;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec2 s=gl_FragCoord.xy/uRes;vec2 p=uView.xy+vec2(s.x,1.0-s.y)*uView.zw;float d=length((p-uLens.xy)*vec2(1.0,1.0/ASPECT));float inLens=uLensKind==0?0.0:1.0-smoothstep(uLens.z*0.96,uLens.z,d);if(uLensKind==1&&inLens>0.5)p=uLens.xy+(p-uLens.xy)/MAG;vec2 q=clamp(p-uShift*(texture(uDepth,p).r-FOCUS),0.0005,0.9995);vec3 day=texture(uPlate,q).rgb,uv=texture(uUv,q).rgb;float beam=uLensKind==2?inLens:0.0;vec3 col=mix(mix(day,uv,beam),uv*0.22,uDark*(1.0-beam));for(int i=0;i<6;i++){if(i>=uLights)break;float k=1.0-smoothstep(0.0,uLight[i].z,length((q-uLight[i].xy)*vec2(1.0,1.0/ASPECT)));vec2 g=q*vec2(220.0,124.0)+vec2(uTime*0.7,-uTime*1.3);float mote=step(0.992,hash(floor(g)))*smoothstep(0.5,0.0,length(fract(g)-0.5));col+=(day*uLight[i].w*k*k+mote*k*0.5)*uLightRgb[i]*(1.0-uDark);}frag=vec4(col*(1.0+uFlash),1.0);}`;
const LENS_CODE: Readonly<Record<LensState['kind'], number>> = { off: 0, loupe: 1, uv: 2 };

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  return gl.getShaderParameter(sh, gl.COMPILE_STATUS) === true ? sh : (gl.deleteShader(sh), null);
}

function makeTex(gl: WebGL2RenderingContext, unit: number): WebGLTexture {
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

function uploadTex(gl: WebGL2RenderingContext, unit: number, tex: WebGLTexture, img: HTMLImageElement): void {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
}

function bindUniforms(gl: WebGL2RenderingContext, prog: WebGLProgram, f: PlateFrame): void {
  const loc = (n: string): WebGLUniformLocation | null => gl.getUniformLocation(prog, n);
  gl.uniform4f(loc('uView'), f.view.x0, f.view.y0, f.view.w, f.view.h);
  gl.uniform2f(loc('uRes'), gl.canvas.width, gl.canvas.height);
  gl.uniform2f(loc('uShift'), f.shift.x, f.shift.y);
  const at = f.lens.kind === 'off' ? { x: 0.5, y: 0.5 } : f.lens.at;
  gl.uniform3f(loc('uLens'), at.x, at.y, f.lensR);
  gl.uniform1i(loc('uLensKind'), LENS_CODE[f.lens.kind]);
  gl.uniform1f(loc('uDark'), f.dark ? 1 : 0);
  gl.uniform1f(loc('uTime'), f.time);
  gl.uniform1f(loc('uFlash'), f.flash);
  const [count, lArr, cArr] = [Math.min(6, f.lights.length), new Float32Array(24), new Float32Array(18)];
  gl.uniform1i(loc('uLights'), count);
  for (let i = 0; i < count; i += 1) {
    const lt = f.lights[i];
    if (!lt) continue;
    const w =
      lt.flicker === 'candle' ? 0.16 * (0.88 + 0.12 * Math.sin(11 * f.time + i) * Math.cos(7.3 * f.time)) : 0.13;
    lArr.set([lt.at.x, lt.at.y, lt.r, w], i * 4);
    cArr.set(lt.rgb, i * 3);
  }
  gl.uniform4fv(loc('uLight'), lArr);
  gl.uniform3fv(loc('uLightRgb'), cArr);
}

export function createPlateGl(canvas: HTMLCanvasElement, onLost: () => void): PlateRenderer | null {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  const [vs, fs] = gl ? [compile(gl, gl.VERTEX_SHADER, VERT), compile(gl, gl.FRAGMENT_SHADER, FRAG)] : [null, null];
  if (!gl || !vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (gl.getProgramParameter(prog, gl.LINK_STATUS) !== true) return null;
  gl.useProgram(prog);
  ['uPlate', 'uUv', 'uDepth'].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(prog, n), i));
  const [t0, t1, t2] = [makeTex(gl, 0), makeTex(gl, 1), makeTex(gl, 2)];
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    onLost();
  });
  return {
    kind: 'gl',
    upload: (i) => [i.plate, i.uv, i.depth].forEach((img, u) => uploadTex(gl, u, [t0, t1, t2][u] ?? t0, img)),
    draw: (f) => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(prog);
      bindUniforms(gl, prog, f);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose: () => {
      [t0, t1, t2].forEach((t) => gl.deleteTexture(t));
      gl.deleteProgram(prog);
    },
  };
}
