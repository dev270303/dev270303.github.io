// Draws one cloud of dots that flows from shape to shape. Plain WebGL2, no library.
// Every shape is a layer in a texture; the vertex shader reads a dot's place in two shapes and flies it from one to the other.

const DEPTH = 3.2; // distance from the eye to the page. At z = 0, y = 1 is the top edge of the window.

const VERT = `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform sampler2DArray uP, uC;
uniform int uA, uB, uSide; uniform float uMix, uTime, uAspect, uPx, uGridA, uGridB, uWave, uWaveA, uSolid, uBoom, uShow, uWords;
uniform mat4 uMA, uMB; uniform vec4 uFly; uniform vec4 uPtr; uniform vec3 uWake[6]; uniform vec3 uHit; uniform vec3 uGlow;
out vec4 vC; out float vHot, vSolid;
float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
vec3 flow(vec3 p){ return sin(p.yzx * 2.3 + vec3(0., 2., 4.) + uTime * .35) + .55 * sin(p.zxy * 4.9 + vec3(1., 5., 3.) - uTime * .5); }
// the life each shape has while it stands still; returns extra brightness in w
vec4 live(vec4 p, vec4 s){
  float hot = 0.;
  if (p.w < 0.) { p.xyz += flow(p.xyz * .7 + s.xyz * 6.) * .05; hot = .25 * sin(uTime * (1. + s.y * 2.) + s.x * 40.); }
  else if (p.w > 0. && p.w < 1.) p.y += max(0., sin(uTime * (1.6 + p.w * 1.5) + p.w * 40.)) * .016;
  else if (p.w >= 1. && p.w < 2.) { float d = abs(fract((p.w - uWave) * 2. + .5) - .5), up = exp(-d * d * 190.) * uWaveA; p.y += up * .34 + max(0., sin(uTime * (2. + s.x * 2.) + s.y * 40.)) * .012; hot = up * 2.2 + step(.992, sin(uTime * (.6 + s.x) + s.y * 900.)) * 1.6; }
  else if (p.w >= 2. && p.w < 3.5) { float d = fract(p.w - uTime * .16); hot = exp(-d * 9.) * 1.1; }
  return vec4(p.xyz, hot);
}
void main(){
  ivec2 at = ivec2(gl_VertexID % uSide, gl_VertexID / uSide); float id = float(gl_VertexID);
  vec4 s = vec4(h1(id), h1(id + 7.1), h1(id + 13.7), h1(id + 29.3));
  vec4 a = texelFetch(uP, ivec3(at, uA), 0), b = texelFetch(uP, ivec3(at, uB), 0), ca = texelFetch(uC, ivec3(at, uA), 0), cb = texelFetch(uC, ivec3(at, uB), 0);
  vec4 la = live(a, s), lb = live(b, s);
  vec3 pa = a.w > 4.5 ? a.xyz : a.w < 0. ? la.xyz * vec3(max(uAspect, .6) * .62, 1., 1.) : (uMA * vec4(la.xyz, 1.)).xyz, pb = b.w > 4.5 ? b.xyz : b.w < 0. ? lb.xyz * vec3(max(uAspect, .6) * .62, 1., 1.) : (uMB * vec4(lb.xyz, 1.)).xyz;
  // each dot leaves at its own moment: a wave sweeps through the shape, with stragglers
  float dir = cos(uFly.z) * pa.x + sin(uFly.z) * pa.y, wait = clamp(.5 + dir * .42, 0., 1.) * .42 + s.x * s.x * .2;
  float e = clamp((uMix * 1.02 - wait) / .38, 0., 1.); e = e * e * e * (e * (e * 6. - 15.) + 10.);
  float bell = 4. * e * (1. - e);
  vec3 p = mix(pa, pb, e), mid = mix(uMA[3].xyz, uMB[3].xyz, e);
  float ang = bell * uFly.y * (.35 + .65 * s.y); vec2 r = p.xy - mid.xy; p.xy = mid.xy + mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * r;
  p += flow(p * 1.4) * bell * uFly.x * (.35 + s.z) + (s.xyz - .5) * bell * uFly.x * .5; p.z += bell * uFly.w * (s.w - .3);
  p += flow(p * 3. + s.x) * .0018 * (1. - uSolid);
  // opening: the dots arrive from everywhere
  if (uBoom > 0.) { float k = clamp(uBoom * 1.5 - s.y * .5, 0., 1.); k = k * k * (3. - 2. * k); vec3 o = normalize(s.xyz - .5 + .001) * vec3(uAspect * 1.5, 1.5, 1.4) * (.5 + s.w); p = mix(p, o, k); float q = k * 2.4; p.xy = mat2(cos(q), sin(q), -sin(q), cos(q)) * p.xy; }
  float w = max(DEPTH() - p.z, .04); vec2 q = p.xy * DEPTH() / w;
  // the pointer pushes dots aside; a click sends out a ring
  vec2 to = q - uPtr.xy; float l = length(to) + 1e-4, push = exp(-l * l / (uPtr.w * uPtr.w)) * uPtr.z; q += to / l * push * .13 * (.5 + s.x);
  for (int i = 0; i < 6; i++) { if (uWake[i].z < .01) continue; vec2 k = q - uWake[i].xy; float d = length(k) + 1e-4, f = exp(-d * d / .022) * uWake[i].z; q += (k / d + (s.yz - .5) * 1.6) * f * .11 * (.3 + s.w); push += f * .6; }
  vec2 th = q - uHit.xy; float lh = length(th) + 1e-4, ringR = uHit.z * 1.9, ring = exp(-pow((lh - ringR) * 7., 2.)) * exp(-uHit.z * 1.7); q += th / lh * ring * .11;
  float lift = push + ring;
  vSolid = uSolid * mix(a.w == 0. ? 1. : 0., b.w == 0. ? 1. : 0., e);
  vec4 c = mix(ca, cb, e); float size = mix(ca.a * uGridA, cb.a * uGridB, e);
  vHot = mix(la.w, lb.w, e) + bell * .35 + ring * 1.1 + push * .35;
  c.rgb = mix(c.rgb, uGlow * (.55 + .6 * s.y), bell * .45);
  float near = DEPTH() / w; size *= mix(near, 1., .25) * (1. - .3 * bell) * (1. + ring * .8);
  float px = size * uPx; float show = (a.w < 0. ? 1. - e : 0.) + (b.w < 0. ? e : 0.); show = mix(uShow, 1., show); show *= mix(1., uWords, mix(step(4.5, a.w), step(4.5, b.w), e));
  vC = vec4(c.rgb * (1. + max(vHot, -.5)), smoothstep(.04, .5, w) * min(1., px * .9) * show);
  gl_PointSize = clamp(px, 1., 26.) + .6; gl_Position = vec4(q.x / uAspect, q.y, 0., 1.);
  if (vC.a < .004) gl_Position = vec4(3., 3., 0., 1.);
}`.replaceAll('DEPTH()', DEPTH.toFixed(1));

const FRAG = `#version 300 es
precision highp float; in vec4 vC; in float vHot, vSolid; uniform float uCover, uGain; out vec4 o;
void main(){ vec2 d = abs(gl_PointCoord - .5) * 2.; float r = mix(length(d), max(d.x, d.y) * .92, vSolid * .75), a = smoothstep(1., mix(.45, .8, vSolid), r) * vC.a;
  o = vec4(vC.rgb * a * uGain, a * uCover); }`;

const QUAD = `#version 300 es
out vec2 vU; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vU = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const SHOWF = `#version 300 es
precision highp float; in vec2 vU; uniform sampler2D uT; uniform vec3 uIn, uOut; uniform vec4 uAt; uniform float uBloom, uTime, uAspect; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 p = (vU * 2. - 1.) * vec2(uAspect, 1.) - uAt.xy; float d = length(p * vec2(1., 1.1)) / uAt.z;
  vec3 bg = mix(uIn, uOut, smoothstep(0., 1., d)); bg += uIn * .12 * sin(p.x * 1.7 + uTime * .12) * sin(p.y * 2.1 - uTime * .09) * exp(-d * d);
  vec4 c = texture(uT, vU); vec3 b = textureLod(uT, vU, 3.).rgb * .34 + textureLod(uT, vU, 4.6).rgb * .4 + textureLod(uT, vU, 6.).rgb * .42;
  vec3 col = bg * (1. - min(c.a, 1.)) + c.rgb + b * uBloom; col = min(col, 1.25); col = mix(col, 1. - exp(-col * 1.35), smoothstep(.72, 1.25, max(col.r, max(col.g, col.b))) * .6);
  o = vec4(col + (h(gl_FragCoord.xy + fract(uTime)) - .5) / 170., 1.);
}`;

export function createEngine(canvas, side, layers) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('no WebGL2');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no float targets');
  const program = (v, f) => {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const dots = program(VERT, FRAG), show = program(QUAD, SHOWF), fade = program(QUAD, '#version 300 es\nprecision lowp float; out vec4 o; void main(){ o = vec4(0.); }');
  gl.bindVertexArray(gl.createVertexArray());
  const array = (unit, format) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, format, side, side, layers);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.NEAREST);
    return t;
  };
  array(0, gl.RGBA32F); array(1, gl.RGBA8);
  const grids = new Float32Array(layers).fill(1), ready = new Uint8Array(layers);
  let W = 0, H = 0, target = null, fbo = gl.createFramebuffer(), dirty = true;

  return {
    ready, depth: DEPTH,
    load(i, shape) { // grid: for pictures, the gap between dots, so they tile without holes
      gl.activeTexture(gl.TEXTURE0); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, side, side, 1, gl.RGBA, gl.FLOAT, shape.p);
      gl.activeTexture(gl.TEXTURE1); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, side, side, 1, gl.RGBA, gl.UNSIGNED_BYTE, shape.c);
      grids[i] = shape.grid ? shape.grid / 0.00465 * 1.12 : 1; ready[i] = 1;
    },
    resize(w, h) {
      if (w === W && h === H) return; W = canvas.width = w; H = canvas.height = h; dirty = true;
      if (target) gl.deleteTexture(target);
      target = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, target);
      gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(W, H))), gl.RGBA16F, W, H);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('no float target');
    },
    draw(s) {
      const aspect = W / H, u = dots.u;
      gl.viewport(0, 0, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.enable(gl.BLEND);
      if (s.trail < 0.02 || dirty) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); dirty = false; }
      else { gl.useProgram(fade.p); gl.blendColor(0, 0, 0, s.trail); gl.blendFunc(gl.ZERO, gl.CONSTANT_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.useProgram(dots.p); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1i(u.uP, 0); gl.uniform1i(u.uC, 1); gl.uniform1i(u.uSide, side); gl.uniform1i(u.uA, s.a); gl.uniform1i(u.uB, s.b);
      const f = { uMix: s.mix, uTime: s.time, uAspect: aspect, uPx: H * 0.00465 * 0.62 * s.size, uGridA: 4 * grids[s.a], uGridB: 4 * grids[s.b], uWave: s.wave, uWaveA: s.waveA, uSolid: s.solid, uBoom: s.boom, uShow: s.show, uWords: s.words, uCover: s.cover, uGain: s.gain };
      for (const k in f) gl.uniform1f(u[k], f[k]);
      gl.uniformMatrix4fv(u.uMA, false, s.ma); gl.uniformMatrix4fv(u.uMB, false, s.mb);
      gl.uniform4fv(u.uFly, s.fly); gl.uniform4fv(u.uPtr, s.ptr); gl.uniform3fv(u['uWake[0]'] ?? u.uWake, s.wake.flat()); gl.uniform3fv(u.uHit, s.hit); gl.uniform3fv(u.uGlow, s.glow);
      gl.drawArrays(gl.POINTS, 0, side * side);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE2); gl.generateMipmap(gl.TEXTURE_2D);
      gl.useProgram(show.p); gl.uniform1i(show.u.uT, 2); gl.uniform3fv(show.u.uIn, s.inner); gl.uniform3fv(show.u.uOut, s.outer); gl.uniform4fv(show.u.uAt, s.at); gl.uniform1f(show.u.uBloom, s.bloom); gl.uniform1f(show.u.uTime, s.time % 1000); gl.uniform1f(show.u.uAspect, aspect);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
