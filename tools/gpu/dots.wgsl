// Draws each particle as a small glowing quad: a thin dash (a table row) while it rests in the
// background, a bright dot once it is part of an answer, stretched into a streak while it flies.

struct Params {
  a: vec4f,   // time, dt, pointer x, pointer y
  b: vec4f,   // canvas w, canvas h (device px), pointer on, burst
  c: vec4f,   // count, dpr, _, _
}
@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var<storage, read> pv: array<vec4f>;
@group(0) @binding(2) var<storage, read> col: array<vec4f>;

struct Out {
  @builtin(position) pos: vec4f,
  @location(0) color: vec3f,
  @location(1) local: vec2f,
}

fn hash(n: f32) -> f32 { return fract(sin(n * 12.9898) * 43758.5453); }

@vertex fn vs_main(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> Out {
  var corners = array<vec2f, 6>(vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
                                vec2f(-1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, 1.0));
  let dpr = params.c.y;
  let res = params.b.xy;
  let s = pv[ii];
  let c = col[ii];
  let f = c.w;
  let h = hash(f32(ii) + 1.0);

  let speed = length(s.zw);
  let flying = clamp(speed / (900.0 * dpr), 0.0, 1.0);
  let dir = select(vec2f(1.0, 0.0), s.zw / max(speed, 0.001), speed > 60.0 * dpr);

  // rest shape: dash (background) or dot (answer); flight stretches along velocity
  let restX = mix((2.0 + h * 3.5) * dpr, 1.25 * dpr, f);
  let restY = mix(0.75 * dpr, 1.25 * dpr, f);
  let hx = restX + flying * 9.0 * dpr;
  let hy = restY;

  let k = corners[vi];
  let world = s.xy + dir * k.x * hx + vec2f(-dir.y, dir.x) * k.y * hy;
  var o: Out;
  o.pos = vec4f(world.x / res.x * 2.0 - 1.0, 1.0 - world.y / res.y * 2.0, 0.0, 1.0);

  // background rows are dim; a few are brighter, like matches in a scan
  let bgBright = 0.16 + step(0.93, h) * 0.35;
  let bright = mix(bgBright, 0.95, f) + flying * 0.35;
  o.color = c.rgb * bright;
  o.local = k;
  return o;
}

@fragment fn fs_main(@location(0) color: vec3f, @location(1) local: vec2f) -> @location(0) vec4f {
  let edge = (1.0 - smoothstep(0.55, 1.0, abs(local.y))) * (1.0 - smoothstep(0.7, 1.0, abs(local.x)));
  return vec4f(color * edge, edge);
}
