// Hero background: a table of rows being scanned.
// Every cell is one row (a short dash). An index scan sweeps across and leaves the rows
// it matched lit in teal; a few rows show up red as bugs and turn teal once the scan fixes
// them. The pointer is a WHERE clause: rows near it light up blue.

struct Params {
  a: vec4f,   // x: time (s), y: scroll (px), z: cell size (px), w: pointer strength 0..1
  b: vec4f,   // xy: canvas size (px), zw: pointer (px, from top-left)
}
@group(0) @binding(0) var<uniform> params: Params;

fn hash2(p: vec2f) -> f32 {
  let q = fract(p * vec2f(123.34, 456.21));
  let r = q + dot(q, q + 45.32);
  return fract(r.x * r.y);
}

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let t = params.a.x;
  let scroll = params.a.y;
  let cell = params.a.z;
  let res = params.b.xy;
  let px = uv * res;

  let bg = vec3f(0.039, 0.047, 0.063);
  let ink = vec3f(0.91, 0.90, 0.86);
  let teal = vec3f(0.18, 0.83, 0.71);
  let blue = vec3f(0.36, 0.55, 1.0);
  let red = vec3f(1.0, 0.36, 0.33);

  // columns drift upward at their own speed, like rows streaming out of a cursor
  let col = floor(px.x / cell);
  let speed = 6.0 + hash2(vec2f(col, 7.0)) * 14.0;
  let y = px.y + t * speed + scroll * 0.35;
  let id = vec2f(col, floor(y / cell));
  let lp = vec2f(fract(px.x / cell), fract(y / cell));

  let h = hash2(id);
  let len = 0.25 + h * 0.6;
  // the dash: a thin horizontal bar starting near the left of its cell
  let dx = smoothstep(0.12, 0.16, lp.x) * (1.0 - smoothstep(0.12 + len, 0.16 + len, lp.x));
  let dy = 1.0 - smoothstep(0.06, 0.11, abs(lp.y - 0.5));
  let dash = dx * dy;

  // index scan: a beam crossing the screen every 9 s, leaving a fading trail
  let cx = (col + 0.5) * cell / res.x;
  let beam = fract(t / 9.0) * 1.5 - 0.25;
  let behind = beam - cx;
  let inBeam = exp(-abs(behind) * 40.0);
  let trail = select(0.0, exp(-behind * 2.2), behind > 0.0);

  let hit = step(h, 0.075);
  let bug = step(0.985, h);

  var c = bg;
  c += ink * dash * 0.085;
  c += ink * dash * inBeam * 0.55;
  c += teal * dash * hit * (0.12 + trail * 0.9);
  // bugs glow red until the beam passes them, then join the fixed rows
  let healed = select(0.0, 1.0, behind > 0.0);
  c += mix(red * (0.55 + 0.25 * sin(t * 5.0 + h * 40.0)), teal * (0.3 + trail), healed) * dash * bug;

  // pointer lens
  let d = length(px - params.b.zw) / cell;
  let lens = exp(-d * d / 26.0) * params.a.w;
  c += blue * dash * lens * 1.1;
  let ring = exp(-pow((d - 5.5) * 1.6, 2.0)) * params.a.w * 0.06;
  c += blue * ring;

  // the beam itself, very faint
  c += teal * exp(-abs(behind) * 160.0) * 0.05;

  // vignette and fade into the page at the bottom
  let v = uv - 0.5;
  c = mix(bg, c, clamp(1.15 - dot(v, v) * 1.3, 0.0, 1.0));
  c = mix(c, bg, smoothstep(0.72, 1.0, uv.y));
  return vec4f(c, 1.0);
}
