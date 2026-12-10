struct Params {
  dt: f32,
  count: u32,
  natt: u32,
  aspect: f32,
  damp: f32,
  soft: f32,
  maxSpeed: f32,
  pad: f32,
}
@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var<storage, read_write> particles: array<vec4f>;
@group(0) @binding(2) var<storage, read> wells: array<vec4f>;

@compute @workgroup_size(64)
fn cs_main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= params.count) { return; }
  let p = particles[i];
  var pos = p.xy;
  var vel = p.zw;
  var acc = vec2f(0.0);
  for (var k = 0u; k < params.natt; k = k + 1u) {
    let w = wells[k];
    let d = w.xy - pos;
    let r2 = dot(d, d) + params.soft;
    let inv = inverseSqrt(r2);
    acc = acc + d * (w.z * inv * inv * inv);
    acc = acc + vec2f(-d.y, d.x) * (w.w * inv * inv);
  }
  vel = (vel + acc * params.dt) * params.damp;
  let sp = length(vel);
  if (sp > params.maxSpeed) { vel = vel * (params.maxSpeed / sp); }
  pos = pos + vel * params.dt;
  let bx = params.aspect * 1.3;
  if (pos.x > bx) { pos.x = pos.x - 2.0 * bx; }
  if (pos.x < -bx) { pos.x = pos.x + 2.0 * bx; }
  if (pos.y > 1.3) { pos.y = pos.y - 2.6; }
  if (pos.y < -1.3) { pos.y = pos.y + 2.6; }
  particles[i] = vec4f(pos, vel);
}
