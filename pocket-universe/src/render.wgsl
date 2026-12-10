struct View {
  aspect: f32,
  size: f32,
  bright: f32,
  palette: f32,
}
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> particles: array<vec4f>;

struct VOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) col: vec3f,
}

fn hash(n: u32) -> f32 {
  var x = n * 747796405u + 2891336453u;
  x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u;
  return f32((x >> 22u) ^ x) / 4294967295.0;
}

@vertex fn vs_main(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VOut {
  var corners = array<vec2f, 6>(vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0), vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0));
  let p = particles[ii];
  let c = corners[vi];
  let sp = length(p.zw);
  let h = hash(ii);
  var o: VOut;
  let s = view.size * (0.7 + 0.8 * h);
  o.pos = vec4f(p.x / view.aspect + c.x * s / view.aspect, p.y + c.y * s, 0.0, 1.0);
  o.uv = c;
  let t = clamp(sp * 0.7, 0.0, 1.0);
  var cold = mix(vec3f(0.22, 0.3, 1.0), vec3f(0.7, 0.25, 1.0), h);
  var hot = mix(vec3f(1.0, 0.55, 0.25), vec3f(1.0, 0.85, 0.5), h);
  if (view.palette > 0.5) {
    cold = mix(vec3f(0.1, 0.8, 0.7), vec3f(0.2, 0.5, 1.0), h);
    hot = mix(vec3f(1.0, 0.35, 0.6), vec3f(1.0, 0.95, 0.7), h);
  }
  o.col = mix(cold, hot, t) + vec3f(smoothstep(1.2, 2.6, sp) * 0.8);
  return o;
}

@fragment fn fs_main(v: VOut) -> @location(0) vec4f {
  let r = dot(v.uv, v.uv);
  if (r > 1.0) { discard; }
  let a = (1.0 - r) * (1.0 - r);
  return vec4f(v.col * a * view.bright, 1.0);
}
