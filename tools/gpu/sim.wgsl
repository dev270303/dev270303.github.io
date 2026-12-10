// Particle simulation: every particle is one "row". Each frame it springs toward its goal:
// a pixel of the current answer (formed) or a resting spot in the background field (ambient).
// The pointer pushes rows away; a burst on scene change throws them into a swirl.

struct Params {
  a: vec4f,   // time, dt, pointer x, pointer y        (pointer in CSS px)
  b: vec4f,   // canvas w, canvas h (device px), pointer on 0..1, burst 0..1
  c: vec4f,   // count, dpr, burst centre x, burst centre y (CSS px)
}
@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var<storage, read_write> pv: array<vec4f>;   // xy position (device px), zw velocity
@group(0) @binding(2) var<storage, read_write> col: array<vec4f>;  // rgb colour, w formed 0..1
@group(0) @binding(3) var<storage, read> goal: array<vec4f>;       // xy (CSS px), z palette id, w formed flag

fn hash(n: f32) -> f32 { return fract(sin(n * 12.9898) * 43758.5453); }

fn palette(id: f32) -> vec3f {
  if (id < 0.5) { return vec3f(0.91, 0.90, 0.86); }      // 0 ink
  if (id < 1.5) { return vec3f(0.18, 0.83, 0.71); }      // 1 teal
  if (id < 2.5) { return vec3f(1.0, 0.36, 0.33); }       // 2 red
  if (id < 3.5) { return vec3f(0.36, 0.55, 1.0); }       // 3 blue
  if (id < 4.5) { return vec3f(0.95, 0.79, 0.49); }      // 4 amber
  return vec3f(0.55, 0.56, 0.6);                         // 5 dim (background rows)
}

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= u32(params.c.x)) { return; }
  let dpr = params.c.y;
  let t = params.a.x;
  let dt = min(params.a.y, 1.0 / 30.0);
  let fi = f32(i);
  let h = hash(fi + 1.0);

  var p = pv[i].xy;
  var v = pv[i].zw;
  let g = goal[i];
  let formed = g.w;

  // where to go: formed rows breathe a little; background rows wander slowly around home
  var tgt = g.xy * dpr;
  if (formed > 0.5) {
    tgt += vec2f(sin(t * 1.3 + h * 40.0), cos(t * 1.1 + h * 30.0)) * 0.6 * dpr;
  } else {
    tgt += vec2f(sin(t * 0.35 + h * 60.0) * 10.0, cos(t * 0.27 + h * 50.0) * 7.0) * dpr;
  }

  // spring: stiffness varies per row so a shape assembles in waves, not all at once
  let k = select(5.0, 46.0, formed > 0.5) * (0.55 + h * 0.9);
  let damp = select(3.2, 9.5, formed > 0.5);
  var acc = (tgt - p) * k - v * damp;

  // pointer pushes rows away
  let m = params.a.zw * dpr;
  let d = p - m;
  let r = 120.0 * dpr;
  let dl = length(d);
  if (params.b.z > 0.01 && dl < r && dl > 0.001) {
    let f = 1.0 - dl / r;
    acc += d / dl * f * f * 14000.0 * dpr * params.b.z;
  }

  // burst: a swirl around the centre when the answer changes
  if (params.b.w > 0.01) {
    let bc = params.c.zw * dpr;
    let q = p - bc;
    let ql = max(length(q), 1.0);
    let tang = vec2f(-q.y, q.x) / ql;
    acc += (tang * (0.6 + h) + q / ql * (h - 0.4)) * 2600.0 * dpr * params.b.w;
  }

  v += acc * dt;
  p += v * dt;
  pv[i] = vec4f(p, v);

  let c = col[i];
  let blend = 1.0 - exp(-dt * 5.0);
  col[i] = vec4f(mix(c.rgb, palette(g.z), blend), mix(c.w, formed, 1.0 - exp(-dt * 3.5)));
}
