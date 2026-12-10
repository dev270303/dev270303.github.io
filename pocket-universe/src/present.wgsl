struct Look { exposure: f32, aspect: f32, pad0: f32, pad1: f32 }
@group(0) @binding(0) var<uniform> look: Look;
@group(0) @binding(1) var trail: texture_2d<f32>;
@group(0) @binding(2) var trailSampler: sampler;

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let c = textureSampleLevel(trail, trailSampler, uv, 0.0).rgb;
  var col = vec3f(1.0) - exp(-c * look.exposure);
  let q = (uv - 0.5) * vec2f(look.aspect, 1.0);
  let bg = vec3f(0.012, 0.01, 0.03) + vec3f(0.02, 0.01, 0.05) * (1.0 - smoothstep(0.0, 1.2, length(q)));
  col = col + bg;
  return vec4f(col, 1.0);
}
