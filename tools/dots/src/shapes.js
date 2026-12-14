// Every picture on the page is the same N dots, arranged differently.
// A shape is { p: x y z tag, c: r g b size } for each dot. x and y are in half-screen-heights, y up.
// tag: below 0 = loose dust, 0 = still, 0..1 = bobs, 1..2 = a stadium seat (for the wave), 2..3 = a pulse of light runs along it, 4 = still and always round, 5 = part of a word, fixed to the page

const GRID = 0.00415; // the usual dot size, as the engine has it
const TAU = Math.PI * 2, { sin, cos, random, sqrt, abs, hypot, floor, min, max, PI } = Math;
const mix = (a, b, k) => a + (b - a) * k, jit = (s) => (random() - 0.5) * s;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const pick = (a) => a[floor(random() * a.length)];

// the colours of the painted wall in the photographs
export const INK = { mustard: hex('#f0b63a'), clay: hex('#dd6650'), leaf: hex('#4fb888'), cream: hex('#fff0d2'), denim: hex('#7d93d6'), sky: hex('#9fd0f5'), dim: hex('#5b6484') };
const { mustard, clay, leaf, cream, denim, sky, dim } = INK, PAINT = [mustard, clay, leaf, cream, denim];

/* ---------- putting a shape together ---------- */
function hilbert(x, y) { // position along a space-filling curve, so neighbours travel together
  let d = 0;
  for (let s = 512; s; s >>= 1) { const rx = x & s ? 1 : 0, ry = y & s ? 1 : 0; d += s * s * ((3 * rx) ^ ry); if (!ry) { if (rx) { x = 1023 - x; y = 1023 - y; } const t = x; x = y; y = t; } }
  return d;
}
function finish(N, dots) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const d of dots) { if (d[3] < 0) continue; x0 = min(x0, d[0]); x1 = max(x1, d[0]); y0 = min(y0, d[1]); y1 = max(y1, d[1]); }
  const s = 1023 / max(x1 - x0, y1 - y0, 1e-6), keys = new Float64Array(N);
  dots.forEach((d, i) => { keys[i] = (hilbert(min(1023, max(0, (d[0] - x0) * s)) | 0, min(1023, max(0, (d[1] - y0) * s)) | 0) + floor(random() * 9000)) * 262144 + i; });
  keys.sort();
  const p = new Float32Array(N * 4), c = new Uint8Array(N * 4);
  for (let i = 0; i < N; i++) { const d = dots[keys[i] % 262144]; p.set([d[0], d[1], d[2], d[3]], i * 4); c.set([d[4], d[5], d[6], min(255, d[7] * 64)], i * 4); }
  return { p, c };
}
const dot = (x, y, z, col, size = 1, tag = 0, light = 1) => [x, y, z, tag, min(255, col[0] * light), min(255, col[1] * light), min(255, col[2] * light), size];
const dust = () => { const a = random() * TAU, r = 0.5 + random() * 1.9; return dot(cos(a) * r * 1.25, sin(a) * r * 0.8, jit(1.8), pick([cream, mustard, sky]), 0.4 + random() ** 5 * 1.3, -1, 0.25 + random() * 0.4); };
// parts = [share, makeDot]; a share above 1 is an exact number of dots
function build(N, parts, loose = 0.025) {
  const dots = []; let left = N - floor(N * loose);
  for (const [w, f] of parts) if (w > 1) { for (let i = 0; i < w && left; i++, left--) dots.push(f(i, w)); }
  const rest = parts.filter(([w]) => w <= 1), total = rest.reduce((a, [w]) => a + w, 0), avail = left;
  for (const [w, f] of rest) { const n = floor(avail * w / total); for (let i = 0; i < n; i++) dots.push(f(i, n)); }
  while (dots.length < N) dots.push(dust());
  return finish(N, dots);
}
const seg = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2] || 0, b[2] || 0, k)];
function sphere() { const z = jit(2), a = random() * TAU, r = sqrt(1 - z * z); return [cos(a) * r, z, sin(a) * r]; }
// a dot on the surface of a box, edges a little brighter
function box(w, h, d, edge = 0.4) {
  const q = [jit(1), jit(1), jit(1)], f = floor(random() * 3); q[f] = random() < 0.5 ? -0.5 : 0.5;
  let light = 0.75 + (f === 1 ? 0.3 : f === 2 ? 0.1 : -0.1);
  if (random() < edge) { const g = (f + 1 + floor(random() * 2)) % 3; q[g] = q[g] < 0 ? -0.5 : 0.5; light = 1.35; }
  return [q[0] * w, q[1] * h, q[2] * d, light];
}

/* ---------- shapes ---------- */
export const loose = (N) => build(N, [], 1);

// me: more dots where there is light and detail, pushed out by the depth of the photograph
export function portrait(N, img, { face, height, dx = 0 }) {
  const H = img.naturalHeight, W = img.naturalWidth / 2, cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const D = g.getImageData(0, 0, W * 2, H).data, at = (x, y) => (y * W * 2 + x) * 4, lum = (i) => (D[i] * 0.3 + D[i + 1] * 0.59 + D[i + 2] * 0.11) / 255;
  const cdf = new Float64Array(W * H); let sum = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = at(x, y); let w = 0;
    if (D[i + 3] > 100) {
      const l = lum(i), e = abs(l - lum(at(min(W - 1, x + 2), y))) + abs(l - lum(at(x, min(H - 1, y + 2)))), near = Math.exp(-(((x / W - face[0]) / face[2]) ** 2 + ((y / H - face[1]) / face[3]) ** 2));
      w = (0.34 + l * 0.62 + min(0.4, e) * 3) * (1 + near * 2.6);
      w *= 1 - 0.93 * max(0, (y / H - 0.8) / 0.2); // the lower edge scatters into loose dots
    }
    sum += w; cdf[y * W + x] = sum;
  }
  const s = height / H, n = floor(N * 0.955), dots = []; let k = 0;
  for (let j = 0; j < n; j++) {
    const u = (j + random()) / n * sum; while (cdf[k] < u && k < W * H - 1) k++;
    const x = k % W, y = floor(k / W), i = at(x, y), z = D[at(x + W, y)] / 255, l = lum(i), low = max(0, (y / H - 0.82) / 0.18), off = random() ** 3 * low * 0.16;
    const up = 0.1 + 0.95 * l ** 0.92, g = up / max(l, 0.04), lift = (v, cool) => min(255, v * min(2.2, g) * 0.98 + 9 * cool * (1 - l));
    dots.push([(x + random() - W / 2) * s + dx + jit(off), (H / 2 - y - random()) * s - off, (z - 0.55) * 0.62 + jit(0.006) + jit(off), 0, lift(D[i], 0.6), lift(D[i + 1], 0.9), lift(D[i + 2], 2.6), 0.6 + l * 0.6]);
  }
  while (dots.length < N) dots.push(dust());
  return finish(N, dots);
}

export function cap(N) { // a graduation cap
  const cloth = hex('#5a6fb8'), R = 0.62;
  return build(N, [
    [0.4, () => { const a = jit(2), b = jit(2), rim = random() < 0.22, u = rim ? (random() < 0.5 ? -1 : 1) : a, v = b, t = random() < 0.5; return dot((t ? u : v) * R, 0.16 + (random() < 0.5 ? 0.018 : -0.018), (t ? v : u) * R, rim ? mustard : cloth, rim ? 1.15 : 0.95, 0, rim ? 1 : 0.75 + 0.35 * random()); }],
    [0.3, () => { const a = random() * TAU, h = random(), r = mix(0.34, 0.37, h); return dot(cos(a) * r, mix(0.13, -0.22, h) - 0.05 * sin(a) * h, sin(a) * r, h > 0.93 ? mustard : cloth, 1, 0, 0.6 + 0.4 * (0.5 + 0.5 * cos(a - 0.6))); }],
    [0.05, () => { const s = sphere(); return dot(s[0] * 0.045, 0.2 + s[1] * 0.03, s[2] * 0.045, mustard, 1.1); }],
    [0.09, () => { const k = random(), a = k < 0.5 ? seg([0, 0.2, 0], [R * 0.82, 0.19, R * 0.5], k * 2) : seg([R * 0.82, 0.19, R * 0.5], [R * 0.86, -0.22, R * 0.54], k * 2 - 1); return dot(a[0] + jit(0.014), a[1] + jit(0.014), a[2] + jit(0.014), mustard, 1, 2 + k); }],
    [0.1, () => { const k = random(), a = random() * TAU, r = 0.018 + 0.045 * k; return dot(R * 0.86 + cos(a) * r, -0.22 - k * 0.2, R * 0.54 + sin(a) * r, mustard, 1, 0, 0.7 + 0.5 * random()); }],
  ]);
}

export function crowd(N) { // little people on a round square; the count on the page divides by the dots
  const M = 420, people = Array.from({ length: M }, (_, i) => { const r = 1.42 * sqrt((i + 0.5) / M), a = i * 2.39996; return [cos(a) * r, sin(a) * r, random() * 0.98 + 0.01, pick(PAINT), pick(['#c98d62', '#a86b45', '#8a5535', '#e0ad84'].map(hex)), 0.9 + random() * 0.2]; });
  return build(N, [[1, () => {
    const [x, z, ph, shirt, skin, s] = pick(people), k = random();
    if (k < 0.24) { const q = sphere(); return dot(x + q[0] * 0.021 * s, 0.128 * s + q[1] * 0.024 * s, z + q[2] * 0.021 * s, skin, 0.8, ph, 1 + q[1] * 0.35); }
    const h = random() ** 0.8, w = h > 0.82 ? mix(0.036, 0.014, (h - 0.82) / 0.18) : mix(0.026, 0.036, h), a = random() * TAU;
    return dot(x + cos(a) * w * s, h * 0.1 * s, z + sin(a) * w * 0.6 * s, h < 0.42 ? dim : shirt, 0.8, ph, 0.8 + 0.4 * sin(a));
  }]], 0.015);
}

export function tickets(N) { // a long stack of tickets with the first ten found
  const card = (bright) => () => {
    const row = floor(random() * (bright ? 10 : 46)), k = random(), W = 0.72, hh = 0.066;
    const y0 = bright ? 0.78 - row * 0.172 : 0.78 - ((row * 7) % 10) * 0.172 + jit(0.001), z0 = bright ? 0.28 : -0.12 - row * 0.085, x0 = bright ? 0 : sin(row * 2.4) * 0.16;
    const L = bright ? 1.05 : 0.42 * (1 - row / 70), tone = [leaf, mustard, clay, sky][(row * 3) % 4];
    let x, y, col, size = 0.9;
    if (k < 0.3) { const e = floor(random() * 4), q = jit(2); x = e < 2 ? (e ? W : -W) : q * W; y = e < 2 ? q * hh : (e === 2 ? hh : -hh); col = cream; }
    else if (k < 0.42) { const a = random() * TAU, r = sqrt(random()) * 0.026; x = -W + 0.08 + cos(a) * r; y = sin(a) * r; col = tone; size = 1.15; }
    else if (k < 0.64) { x = -W + 0.16 + random() * (0.44 + 0.3 * abs(sin(row * 1.7))); y = 0.022 + jit(0.018); col = cream; }
    else if (k < 0.76) { x = -W + 0.16 + random() * (0.26 + 0.2 * abs(cos(row * 2.1))); y = -0.026 + jit(0.012); col = dim; }
    else if (k < 0.86) { x = W - 0.24 + random() * 0.17; y = jit(0.05); col = tone; }
    else { x = jit(2) * W; y = jit(2) * hh; col = bright ? denim : dim; size = 0.7; }
    return dot(x + x0, y + y0, z0, col, size, 0, L);
  };
  return build(N, [[0.56, card(true)], [0.44, card(false)]]);
}

// Orbit Arena at its real size: two tiers, 24 sections, one dot for each of the 16,656 seats
export const SEATS = 16656;
function ring(d) {
  const n = 720, pts = [], len = [0];
  for (let i = 0; i <= n; i++) { const a = i / n * TAU, c = cos(a), s = sin(a); pts.push([Math.sign(c) * abs(c) ** 0.52 * (5.95 + d), Math.sign(s) * abs(s) ** 0.52 * (4.1 + d)]); if (i) len.push(len[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
  return (f) => { const l = f * len[n]; let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= l) lo = m; else hi = m; } const k = (l - len[lo]) / (len[hi] - len[lo] || 1); return [mix(pts[lo][0], pts[hi][0], k), mix(pts[lo][1], pts[hi][1], k)]; };
}
export function stadium(N) {
  const seats = [], shirts = [mustard, cream, clay, leaf, denim, denim, denim];
  for (const [rows, base, d0, y0, rise] of [[16, 20, 0.12, 0.12, 0.042], [12, 24, 1.3, 1.2, 0.072]]) for (let r = 0; r < rows; r++) {
    const at = ring(d0 + r * 0.085), n = base + (r >> 1);
    for (let s = 0; s < 24; s++) for (let k = 0; k < n; k++) { const f = (s + 0.06 + 0.88 * (k + 0.5) / n) / 24, [x, z] = at(f); seats.push([x, y0 + r * rise, z, f]); }
  }
  const roofs = [0.95, 1.3, 1.65, 2, 2.35, 2.7].map(ring), fin = ring(2.8), lamp = ring(0.97), board = ring(1.16);
  const line = (k) => { // pitch markings, in metres
    const px = 11.05 / 105, r = random(), end = random() < 0.5 ? -1 : 1; let x, z;
    if (r < 0.4) { const q = random() * 346; x = q < 210 ? (q % 105) - 52.5 : end * 52.5; z = q < 210 ? (q < 105 ? -34 : 34) : ((q - 210) % 68) - 34; }
    else if (r < 0.54) { x = 0; z = jit(68); } else if (r < 0.72) { const a = random() * TAU; x = cos(a) * 9.15; z = sin(a) * 9.15; }
    else { const q = random() * 73.3; x = end * (52.5 - (q < 33 ? q % 16.5 : 16.5)); z = q < 33 ? (q < 16.5 ? -20.15 : 20.15) : q - 33 - 20.15; }
    return dot(x * px, 0.04, z * px, cream, 1.1, 0, 1.1);
  };
  return build(N, [
    [SEATS, (i) => { const [x, y, z, f] = seats[i], q = random() < 0.6; return dot(x, y + 0.03, z, q ? pick(shirts) : denim, 1.15, 1 + min(0.999, f), q ? 1.05 : 0.6); }],
    [0.3, () => { const x = jit(11.7), z = jit(8.1), s = floor((x + 6) / 0.65) & 1; return dot(x, 0.02, z, leaf, 1.25, 0, s ? 0.62 : 0.46); }],
    [0.13, line],
    [0.2, () => { const k = random() * 5, i = floor(k), f = random(), a = roofs[i](f), b = roofs[i + 1](f); return dot(mix(a[0], b[0], k - i), 2.9 - k * 0.06, mix(a[1], b[1], k - i), dim, 1.1, 0, 0.5 + 0.1 * k); }],
    [0.22, () => { const f = floor(random() * 190) / 190, [x, z] = fin(f), h = random(); return dot(x + jit(0.03), h * 2.6, z + jit(0.03), h < 0.6 ? hex('#4fe0c4') : dim, 1.1, 0, mix(1.15, 0.45, h)); }],
    [0.04, () => { const f = floor(random() * 84) / 84, [x, z] = lamp(f); return dot(x + jit(0.05), 2.88 + jit(0.05), z + jit(0.05), [255, 255, 250], 1.9, 0, 1.2); }],
    [0.05, () => { const f = random(), [x, z] = board(f); return dot(x, 1 + jit(0.15), z, floor(f * 40) % 3 ? mustard : clay, 1, 2 + (f * 4) % 1, 0.8); }],
  ], 0.01);
}

export function mandala(N) { // the painting on the wall behind me: twelve petals for the other twelve projects
  const at = (r, a, z = 0) => [cos(a) * r, sin(a) * r, z], line = (a, b, col, w = 0.012) => { const q = seg(a, b, random()); return dot(q[0] + jit(w), q[1] + jit(w), q[2], col, 0.95, 0, 0.85 + random() * 0.3); };
  const circle = (r, col, w = 0.016) => (i) => { const a = random() * TAU, rr = r + jit(w); return dot(...at(rr, a, 0), col, 0.95, 2 + a / TAU, 0.9); }, slice = TAU / 12;
  const leafOf = (n, r0, r1, wide, fill, rim, z) => () => { const i = floor(random() * n), a = (i + 0.5) / n * TAU, k = random(), w = sin(k * PI) * wide, e = random() < 0.4, s = e ? (random() < 0.5 ? -1 : 1) : jit(2) * 0.8, p = at(mix(r0, r1, k), a, z); return dot(p[0] - sin(a) * w * s, p[1] + cos(a) * w * s, p[2], e ? rim : fill, 0.95, 0, e ? 1.1 : 0.75); };
  return build(N, [
    [0.1, leafOf(8, 0.02, 0.2, 0.045, leaf, mustard, 0.1)], [0.03, circle(0.235, clay)], [0.02, circle(0.26, mustard)],
    [0.15, leafOf(12, 0.27, 0.43, 0.052, mustard, clay, 0.05)], [0.03, circle(0.445, clay)], [0.03, circle(0.475, mustard)],
    [0.2, () => { const n = 24, i = floor(random() * n), k = floor(random() * 5), a0 = i / n * TAU, w = TAU / n, up = i & 1, r0 = up ? 0.49 : 0.63, r1 = up ? 0.63 : 0.49, s = k / 5; return line(at(r0, a0 + w * s * 0.5), at(mix(r0, r1, 1 - s), a0 + w * 0.5), k ? cream : leaf, 0.007); }],
    [0.08, () => { const n = 24, i = floor(random() * n), w = TAU / n, r = [0.49, 0.63]; return line(at(r[i & 1], i * w), at(r[(i + 1) & 1], (i + 1) * w), leaf); }],
    [0.04, circle(0.645, mustard, 0.024)], [0.03, circle(0.68, clay)],
    [0.2, () => { const i = floor(random() * 12), a = i * slice, t = at(0.9, a, 0.08), b = [at(0.69, a - slice * 0.46), at(0.69, a + slice * 0.46)], k = random(); if (k < 0.45) return line(b[floor(random() * 2)], t, clay, 0.014); const q = random(), m = random() ** 1.2; return line(seg(seg(b[0], b[1], q), t, m), seg(seg(b[0], b[1], q), t, m), mustard, 0.01); }],
    [0.05, () => { const i = floor(random() * 12), a = i * slice, q = random() * TAU, r = sqrt(random()) * 0.026, p = at(0.945, a, 0.08); return dot(p[0] + cos(q) * r, p[1] + sin(q) * r, p[2], cream, 1.25, 0, 1.15); }],
  ]);
}

export function chart(N) { // bars and a line climbing over them
  const v = [0.34, 0.46, 0.4, 0.58, 0.66, 0.6, 0.82, 1.04], x = (i) => (i - 3.5) * 0.2, top = (k) => { const i = min(6, floor(k)), f = k - i, s = f * f * (3 - 2 * f); return mix(v[i], v[i + 1], s) + 0.14; };
  return build(N, [
    [0.62, () => { const i = floor(random() * 8), b = box(0.13, v[i], 0.13); return dot(x(i) + b[0], b[1] + v[i] / 2 - 0.6, b[2], i === 7 ? mustard : denim, 0.95, 0, b[3] * (0.7 + 0.35 * (b[1] / v[i] + 0.5))); }],
    [0.2, () => { const k = random() * 7, a = random() * TAU, r = 0.013; return dot(x(k), top(k) - 0.6 + cos(a) * r, sin(a) * r, cream, 1.05, 2 + k / 7, 0.9); }],
    [0.06, () => { const i = floor(random() * 8), s = sphere(); return dot(x(i) + s[0] * 0.03, top(i) - 0.6 + s[1] * 0.03, s[2] * 0.03, clay, 1.1); }],
    [0.12, () => { const g = floor(random() * 9), q = jit(1); return random() < 0.5 ? dot(q * 1.9, -0.6, (g - 4) * 0.12, dim, 0.8, 0, 0.8) : dot((g - 4) * 0.2, -0.6, q, dim, 0.8, 0, 0.8); }],
  ]);
}

export function relay(N) { // a ticket passed between five people
  const P = [0, 1, 2, 3, 4].map((i) => { const a = PI * 0.95 - i * PI * 0.225; return [cos(a) * 0.82 + (i - 2) * 0.03, sin(a) * 0.62 - 0.34 + (i & 1) * 0.16, sin(i * 1.9) * 0.22]; }), col = [clay, mustard, sky, cream, leaf];
  return build(N, [
    [0.52, () => { const i = floor(random() * 5), s = sphere(), l = 0.6 + 0.5 * max(0, s[0] * -0.4 + s[1] * 0.7 + s[2] * 0.5); return dot(P[i][0] + s[0] * 0.115, P[i][1] + s[1] * 0.115, P[i][2] + s[2] * 0.115, col[i], 1, 0, l); }],
    [0.12, () => { const i = floor(random() * 5), a = random() * TAU, r = 0.165 + jit(0.008); return dot(P[i][0] + cos(a) * r, P[i][1] + sin(a) * r, P[i][2], col[i], 0.9, 2 + a / TAU); }],
    [0.16, () => { const i = floor(random() * 4), k = random(), q = seg(P[i], P[i + 1], k), a = random() * TAU; return dot(q[0] + cos(a) * 0.01, q[1] + sin(k * PI) * 0.1 + sin(a) * 0.01, q[2], cream, 0.95, 2 + (i + k) / 4, 0.8); }],
    [0.2, () => { const e = random() < 0.35, u = jit(2), v = jit(2), s = random() < 0.5 ? -1 : 1, t = random() < 0.5; let x = e ? (t ? s : u) : u, y = e ? (t ? v : s) : v; const l = !e && abs(y) < 0.7 && (floor((y + 1) * 4) & 1) && x > -0.75 && x < 0.5; return dot(x * 0.2, y * 0.13 - 0.46, 0.2, e || l ? cream : dim, 0.95, 0, e ? 1.1 : l ? 1 : 0.55); }],
  ]);
}

const PIPS = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, 1], [-1, 1], [1, -1]], [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]]];
export function dice(N) { // two dice, mid-throw
  const D = [{ c: [-0.36, 0.1, 0.1], s: 0.3, a: 0.6, b: 0.5, col: cream, pip: clay }, { c: [0.42, -0.2, -0.05], s: 0.26, a: -0.5, b: 0.9, col: clay, pip: cream }];
  const put = (d, q, col, size, l) => { let [x, y, z] = q.map((v) => v * d.s); [x, z] = [x * cos(d.a) - z * sin(d.a), x * sin(d.a) + z * cos(d.a)]; [y, z] = [y * cos(d.b) - z * sin(d.b), y * sin(d.b) + z * cos(d.b)]; return dot(x + d.c[0], y + d.c[1], z + d.c[2], col, size, 0, l); };
  const face = (f, u, v) => [[u, v, 1], [1, u, v], [u, 1, v], [u, -1, v], [-1, u, v], [u, v, -1]][f];
  return build(N, [
    [0.72, () => { const d = pick(D), f = floor(random() * 6); let u = jit(2), v = jit(2); if (random() < 0.28) u = u < 0 ? -0.98 : 0.98; const n = hypot(max(0, abs(u) - 0.8), max(0, abs(v) - 0.8)), q = face(f, u, v).map((c) => c * (1 - n * 0.18)); return put(d, q, d.col, 0.95, [1, 0.72, 1.12, 0.5, 0.6, 0.5][f] * (abs(u) > 0.95 || abs(v) > 0.95 ? 1.2 : 0.72)); }],
    [0.28, () => { const d = pick(D), f = floor(random() * 6), [a, b] = pick(PIPS[f + 1]), t = random() * TAU, r = sqrt(random()) * 0.17; return put(d, face(f, a * 0.5 + cos(t) * r, b * 0.5 + sin(t) * r).map((c) => c * 1.015), d.pip, 1.15, 1); }],
  ]);
}

export function voyage(N) { // a paper plane and the looping route it flew from the pin
  const A = [[0.62, 0.34, 0.2], [-0.1, 0.46, -0.28], [0.06, 0.2, 0.02], [0.12, 0.06, 0.34], [0.02, 0.06, 0.06]]; // nose, left wing, fold, right wing, keel
  const tri = (a, b, c, col, l) => () => { let u = random(), v = random(); if (u + v > 1) { u = 1 - u; v = 1 - v; } if (random() < 0.3) { const e = floor(random() * 3); if (e === 0) u = 0; else if (e === 1) v = 0; else v = 1 - u; l = 1.2; } else l = 0.85; const q = [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * u + (c[i] - a[i]) * v); return dot(...q, col, 1, 0, l); };
  const path = (k) => { const a = k * TAU * 1.12 - 1.2; return [mix(-0.78, 0.02, k) + sin(k * PI * 2) * 0.16, mix(-0.52, 0.16, k) + sin(a) * 0.2 * sin(k * PI), cos(a) * 0.35 * sin(k * PI)]; };
  return build(N, [
    [0.2, tri(A[0], A[1], A[2], cream)], [0.2, tri(A[0], A[3], A[4], cream)], [0.14, tri(A[0], A[2], A[4], mustard)],
    [0.16, () => { const k = random(), q = path(floor(k * 34) / 34 + (k * 34 % 1) * 0.017); return dot(q[0] + jit(0.016), q[1] + jit(0.016), q[2] + jit(0.016), mustard, 1.05, 2 + k); }],
    [0.22, () => { const s = sphere(), k = s[1] < 0 ? 1 + s[1] * s[1] * 0.95 : 1; if (hypot(s[0], s[1]) < 0.42 && s[2] > 0) return dot(-0.78 + s[0] * 0.15, -0.3 + s[1] * 0.15, 0.13, cream, 1); return dot(-0.78 + s[0] * 0.15 * (s[1] < 0 ? sqrt(1 - s[1] * s[1] * 0.2) : 1), -0.3 + s[1] * 0.15 * k, s[2] * 0.15, clay, 1, 0, 0.75 + 0.35 * s[2]); }],
    [0.08, () => { const a = random() * TAU, r = 0.1 + 0.07 * floor(random() * 3) + jit(0.008); return dot(-0.78 + cos(a) * r, -0.61, sin(a) * r, dim, 0.9, 2 + r * 3); }],
  ]);
}

// pictures standing exactly where the page shows them. rects are in shape units: [x, y, w, h] from the centre
// the words on the page, as dots. list = [{ x, y, w, h, text, font, color }] in css pixels; an entry without text is a button's background
export function words(N, list, W, H) {
  const ink = [[], []], out = [], cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true });
  [0, 1].forEach((big) => {
    g.clearRect(0, 0, W, H); g.textBaseline = 'alphabetic';
    for (const t of list) {
      if (+(t.size >= 28) !== big) continue; g.fillStyle = t.color;
      if (!t.text) { g.beginPath(); g.roundRect(t.x, t.y, t.w, t.h, t.h / 2); g.fill(); continue; }
      g.font = t.font; const m = g.measureText(t.text), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent;
      g.save(); g.translate(t.x, t.y + (t.h - up - down) / 2 + up); g.scale(t.w / (m.width || 1), 1); g.fillText(t.text, 0, 0); g.restore();
    }
    const D = g.getImageData(0, 0, W, H).data; for (let i = 0; i < W * H; i++) if (D[i * 4 + 3] > 110) ink[big].push(i, D[i * 4], D[i * 4 + 1], D[i * 4 + 2]);
  });
  const a = ink[0].length / 4, b = ink[1].length / 4; if (!a && !b) return null;
  const nb = b ? (a ? floor(N * min(0.6, max(0.35, b / (a * 2.2 + b)))) : N) : 0;
  [[ink[1], nb, 0.86], [ink[0], N - nb, 0.56]].forEach(([q, n, size]) => { const m = q.length / 4, step = m / n, spread = max(1, sqrt(step)); for (let j = 0; j < n; j++) { const k = floor((j + random()) * step) % m * 4, i = q[k]; out.push([((i % W) + 0.5 + jit(spread * 0.5) - W / 2) / (H / 2), (H / 2 - floor(i / W) - 0.5 + jit(spread * 0.5)) / (H / 2), 0, 5, q[k + 1], q[k + 2], q[k + 3], size * min(1.5, 900 / H)]); } });
  return finish(N, out);
}
// a shape and the words beside it, in one layer. With no words, those dots join the shape
export function join(shape, text, total) {
  const n = shape.p.length / 4, p = new Float32Array(total * 4), c = new Uint8Array(total * 4), k = shape.grid ? GRID / shape.grid : 1; p.set(shape.p); c.set(shape.c);
  if (text) { p.set(text.p, n * 4); c.set(text.c, n * 4); if (k !== 1) for (let i = n; i < total; i++) c[i * 4 + 3] = min(255, c[i * 4 + 3] * k); }
  else for (let i = n; i < total; i++) { const j = floor((i - n) * n / (total - n)) * 4; p.set(shape.p.subarray(j, j + 4), i * 4); c.set(shape.c.subarray(j, j + 4), i * 4); }
  return { p, c, grid: shape.grid };
}

// beside = { shape, x, y, s, rx, ry }: two dots in five stay in the shape they came from, which moves over to stand next to the picture
export function pictures(N, list, beside, loosePart = 0.022) {
  const total = N, kept = (i) => beside && i % 5 < 2; if (beside) N -= Math.ceil(N / 5) + Math.ceil((N - 1) / 5);
  const area = list.reduce((a, l) => a + l.rect[2] * l.rect[3], 0), dots = [], n = floor(N * (1 - loosePart));
  list.forEach(({ img, rect: [cx, cy, w, h], round }, t) => {
    const iw = img.naturalWidth, ih = img.naturalHeight, s = max(w / iw, h / ih), sw = w / s, sh = h / s; // cover, from the top
    const m = t === list.length - 1 ? n - dots.length : floor(n * w * h / area), cols = floor(sqrt(m * w / h)), rows = Math.ceil(m / cols), cv = document.createElement('canvas'); cv.width = cols; cv.height = rows;
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, (iw - sw) / 2, 0, sw, sh, 0, 0, cols, rows);
    const D = g.getImageData(0, 0, cols, rows).data;
    for (let i = 0; i < m; i++) { const x = i % cols, y = floor(i / cols), k = i * 4, ex = max(0, round - min(x + 0.5, cols - x - 0.5) / cols * w), ey = max(0, round - min(y + 0.5, rows - y - 0.5) / rows * h); if (hypot(ex, ey) > round) continue; dots.push([cx + ((x + 0.5) / cols - 0.5) * w * 0.994, cy + (0.5 - (y + 0.5) / rows) * h * 0.99, 0, 0, D[k], D[k + 1], D[k + 2], 1]); }
  });
  while (dots.length < N) dots.push(dust());
  const pic = finish(N, dots.slice(0, N)), grid = sqrt(area / n); // space between dots, so they can touch
  if (!beside) return { ...pic, grid };
  const p = new Float32Array(total * 4), c = new Uint8Array(total * 4), { shape, x, y, s, rx, ry } = beside;
  for (let i = 0, j = 0; i < total; i++) {
    const k = i * 4;
    if (!kept(i)) { p.set(pic.p.subarray(j * 4, j * 4 + 4), k); c.set(pic.c.subarray(j * 4, j * 4 + 4), k); j++; continue; }
    const [a, b, d, tag] = shape.p.subarray(k, k + 4); c.set(shape.c.subarray(k, k + 4), k);
    if (tag < 0) { p.set([a, b, d, tag], k); c[k + 3] = min(255, c[k + 3] * GRID / grid); continue; }
    const X = a * cos(ry) + d * sin(ry), Z = d * cos(ry) - a * sin(ry);
    p.set([x + X * s, y + (b * cos(rx) - Z * sin(rx)) * s, (b * sin(rx) + Z * cos(rx)) * s, tag || 4], k); c[k + 3] = min(255, c[k + 3] * 1.15 * GRID / grid);
  }
  return { p, c, grid };
}
