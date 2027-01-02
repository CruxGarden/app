import type { Light } from './lighting';
import { sceneResolution } from './resolution';
import forest from './garden.frag?raw';
import orb from './gyro.frag?raw';
import { material as params } from './material';

type Layer = { w: number; h: number; f: WebGLFramebuffer; t: WebGLTexture };
type Uniforms = Record<string, number | number[]>;
export function garden(el: HTMLCanvasElement) {
  const context = el.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'low-power',
  });
  if (!context) throw Error('WebGL 2 unavailable');
  const gl = context;
  const programs: WebGLProgram[] = [];
  function shader(kind: number, source: string) {
    const s = gl.createShader(kind);
    if (!s) throw Error('No shader');
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw Error(log ?? 'Shader compile failed');
    }
    return s;
  }
  const vertexSource = `#version 300 es
 out vec2 qt_TexCoord0;
 void main(){
  vec2 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  qt_TexCoord0=vec2(uv.x,1.-uv.y);
  gl_Position=vec4(uv*2.-1.,0.,1.);
 }`;
  function pass(source: string) {
    const p = gl.createProgram();
    if (!p) throw Error('No shader program');
    programs.push(p);
    for (const stage of [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER]) {
      const vertex = source === forest ? vertexSource.replace('1.-uv.y', 'uv.y') : vertexSource;
      const sh = shader(stage, stage === gl.VERTEX_SHADER ? vertex : source);
      gl.attachShader(p, sh);
      gl.deleteShader(sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(p) ?? 'Shader link failed');
    const keys = new Map<string, WebGLUniformLocation | null>();
    return (target: Layer | null, tex: Layer | null, data: Uniforms) => {
      gl.useProgram(p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target?.f || null);
      gl.viewport(0, 0, target?.w || gl.drawingBufferWidth, target?.h || gl.drawingBufferHeight);
      gl.bindTexture(gl.TEXTURE_2D, tex?.t || null);
      for (const [key, value] of Object.entries(data)) {
        if (!keys.has(key)) keys.set(key, gl.getUniformLocation(p, key));
        const loc = keys.get(key);
        if (!loc) continue;
        if (typeof value === 'number') gl.uniform1f(loc, value);
        else if (value.length === 2) gl.uniform2fv(loc, value);
        else if (value.length === 3) gl.uniform3fv(loc, value);
        else gl.uniform4fv(loc, value);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }
  const layers = pass(forest),
    gyro = pass(orb);
  function buffer(w: number, h: number) {
    const f = gl.createFramebuffer(),
      t = gl.createTexture();
    if (!t || !f) throw Error('GPU allocation failed');
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const mode of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, mode, gl.LINEAR);
    for (const mode of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, mode, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Incomplete scene buffer');
    return { f, t, w, h };
  }

  const empty = buffer(1, 1);
  let far: Layer,
    near: Layer,
    size = 0,
    center = [0.5, 0.5],
    prev = -1;
  let previousLight: Light | undefined;
  function free(layer?: Layer) {
    if (layer) {
      gl.deleteFramebuffer(layer.f);
      gl.deleteTexture(layer.t);
    }
  }
  function resize(r: DOMRect) {
    const w = Math.max(1, el.clientWidth);
    const h = Math.max(1, el.clientHeight);
    center = [(r.x + r.width / 2) / w, (r.y + r.height / 2) / h];
    size = r.width / (2.158 * Math.min(w, h));
    const { screen, forest } = sceneResolution(w, h, window.devicePixelRatio);
    prev = -1;
    if (el.width !== screen.width) el.width = screen.width;
    if (el.height !== screen.height) el.height = screen.height;
    if (near && near.w === forest.width && near.h === forest.height) return;
    free(far);
    free(near);
    far = buffer(Math.ceil(forest.width / 4), Math.ceil(forest.height / 4));
    near = buffer(forest.width, forest.height);
  }
  function draw(sec: number, light: Light, paused: boolean) {
    const { level: tone, morning, blue, bearing } = light;
    const a = (sec * Math.PI) / 16;
    if (light !== previousLight || prev < 0 || sec - prev >= 1 / 24 || paused) {
      const args = {
        qt_Opacity: 1,
        sunlight: [light.sun, light.gold],
        morning,
        midnight: blue,
        silver: light.midnight,
        bearing,
        dawn: tone,
        framing: 0,
        clockTime: sec * 0.75,
        weather: [0.11, 0, 0, 0],
        bloom: 0.14 * (1 - Math.cos(2 * a)),
        travel: 0,
        lamp: [...center, 0.96 + 0.12 * Math.sin(4 * a), 1],
        resolution: [near.w, near.h],
      };
      layers(far, empty, { ...args, rear: 1 });
      layers(near, far, { ...args, rear: 0 });
      previousLight = light;
      prev = sec;
    }
    gyro(null, near, {
      ...params,
      silver: light.midnight,
      qt_Opacity: 1,
      center,
      viewport: [gl.drawingBufferWidth, gl.drawingBufferHeight, sec, size],
      pose: [a, -a, a, 0],
      bearings: [a + 2.35619449, -a - 2.35619449, a, 0],
      dawn: tone,
      showUI: 0,
      framing: 0,
      headerShade: 0,
      heart: [0.025 * 0.59 * (Math.sin(4 * a) + 0.26 * Math.sin(2 * a)), 0, 0, 0],
      trails: paused ? [0, 0, 0, 0] : params.trails,
    });
  }
  return {
    draw,
    resize,
    dispose() {
      free(empty);
      free(far);
      free(near);
      for (const p of programs) gl.deleteProgram(p);
    },
  };
}
