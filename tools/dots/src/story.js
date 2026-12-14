// What the dots become, in order. Whole numbers are the page's sections; halves are shapes they pass through on the way.
import { createEngine } from './engine.js';
import * as S from './shapes.js';

const { sin, cos, min, max, abs, PI, floor, exp } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/* ---------- small matrix kit (column-major) ---------- */
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const pose = (x, y, z, s, rx = 0, ry = 0, rz = 0) => {
  const [a, b, c, d, e, f] = [cos(rx), sin(rx), cos(ry), sin(ry), cos(rz), sin(rz)];
  const X = [1, 0, 0, 0, 0, a, b, 0, 0, -b, a, 0, 0, 0, 0, 1], Y = [c, 0, -d, 0, 0, 1, 0, 0, d, 0, c, 0, 0, 0, 0, 1], Z = [e, f, 0, 0, -f, e, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const m = mul(Z, mul(X, Y)); for (let i = 0; i < 12; i++) if (i % 4 < 3) m[i] *= s; m[12] = x; m[13] = y; m[14] = z; return m;
};
const look = (eye, at, s, depth, x, y) => { // a camera flying round a shape, turned into a pose for the shape
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  const z = norm(sub(eye, at)), X = norm(cross([0, 1, 0], z)), Y = cross(z, X);
  return new Float32Array([X[0] * s, Y[0] * s, z[0] * s, 0, X[1] * s, Y[1] * s, z[1] * s, 0, X[2] * s, Y[2] * s, z[2] * s, 0, x - dot(X, eye) * s, y - dot(Y, eye) * s, depth - dot(z, eye) * s, 1]);
};
const along = (pts, k) => { const n = pts.length - 1, i = min(n - 1, floor(k * n)), f = k * n - i, g = (j) => pts[clamp(j, 0, n)]; const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return b.map((v, j) => 0.5 * (2 * v + (c[j] - a[j]) * f + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * f * f + (3 * v - a[j] - 3 * c[j] + d[j]) * f ** 3)); };

/* ---------- the arena flight: from outside, over the roof, down into a seat ---------- */
const EYES = [[-9, 8.6, 17], [-5, 9.4, 12.5], [0, 6.4, 7.6], [0.9, 2.1, 5.3], [0.9, 0.86, 5.05]], LOOKS = [[0, 0.8, 0], [0, 0.4, 0], [0, 0.2, -0.6], [0, 0.5, -2], [-0.5, 0.8, -3]];
const arena = (c) => { LOOKS[4][1] = c.wide ? 1.5 : 1.75;
  const k = smooth(5.12, 5.9, c.t), e = along(EYES, k), l = along(LOOKS, k), a = c.time * 0.05 * (1 - k) + c.mx * mix(0.25, 0.05, k), out = (1 - k) * (c.wide ? 1 : 1.35) + k;
  const eye = [(e[0] * cos(a) - e[2] * sin(a)) * out, e[1] * out - c.my * 0.4 * (1 - k), (e[0] * sin(a) + e[2] * cos(a)) * out];
  return look(eye, [l[0] + c.mx * 1.4 * k, l[1] + max(0, -c.my) * 0.4 * k, l[2]], mix(c.wide ? 0.119 * min(1, c.aspect / 1.5) ** 1.8 : 0.15, 0.17, k), c.depth, (c.wide ? c.aspect * 0.5 : 0) * (1 - k), mix(c.wide ? -0.02 : 0.42, c.wide ? -0.12 : -0.1, k));
};

// where a shape stands: beside the words on wide screens, above them on narrow ones
const stand = ({ side = 1, x = 0.45, y = 0, s = 1, ny = 0.38, ns = 0.6, rx = 0, ry = 0, spin = 0.12, speed = 0.35, turn = 0 }) => (c) =>
  pose(c.wide ? side * c.aspect * x : 0, c.wide ? y : ny, 0, c.wide ? s * min(1, c.aspect / 1.45) : ns * min(1.25, c.aspect / 0.46), rx + c.my * 0.14, ry + sin(c.time * speed) * spin + c.mx * 0.3 + turn * (c.t - c.at), 0);
const flat = (c) => { const d = c.t - c.at, o = Math.sign(d) * max(0, abs(d) - 0.12); return pose(0, o * -0.5, -abs(o) * 0.9, 1, o * 0.7, o * 1.5); };

/* fly = [how far dots stray, how much the cloud twists, the direction the change sweeps in, how far it leaps towards you] */
const BEATS = [
  { t: 0, layer: 'me2', m: stand({ x: 0.44, y: -0.06, s: 1, ny: 0.3, ns: 0.66, spin: 0.16 }), fly: [0.2, 1, 0, 0.8], glow: '#ffd9a0', bloom: 0.13, cover: 0.97, bg: ['#34437e', '#080a16'] },
  { t: 1, layer: 'cap', m: stand({ rx: 0.42, s: 1, spin: 0.5, ry: 0.5, speed: 0.5 }), fly: [0.34, 2.4, 1.57, 0.9], glow: '#f0b63a', bloom: 0.55, bg: ['#4a3410', '#0f0a03'] },
  { t: 2, layer: 'crowd', m: (c) => pose(c.wide ? c.aspect * 0.53 : 0, c.wide ? -0.06 : 0.4, c.wide ? -0.1 : -0.4, c.wide ? 0.6 * min(1, c.aspect / 1.5) : 0.56, 0.62 + c.my * 0.1, c.time * 0.06 + c.mx * 0.3), fly: [0.22, -1.6, -1.57, 1], glow: '#fff0d2', bloom: 0.45, bg: ['#12473a', '#03100c'] },
  { t: 3, layer: 'tickets', m: stand({ ry: -0.5, rx: 0.1, s: 0.84, ny: 0.47, ns: 0.44, spin: 0.08 }), fly: [0.26, 0.9, 0, 1.2], glow: '#4fb888', bloom: 0.4, bg: ['#57231b', '#130605'] },
  { t: 4, layer: 'mandala', m: (c) => pose(c.wide ? c.aspect * 0.46 : 0, c.wide ? 0.02 : 0.4, 0, c.wide ? 0.86 * min(1, c.aspect / 1.5) : 0.45 * min(1.5, c.aspect / 0.46), c.my * 0.2, c.mx * 0.3, c.time * 0.05), fly: [0.3, 5, 0, 1.4], glow: '#f0b63a', bloom: 0.5, bg: ['#3f2a0b', '#0d0802'] },
  { t: 5, layer: 'arena', m: arena, hold: 0.1, fly: [0.4, -2.8, 0.8, 0.9], glow: '#4fe0c4', bloom: 0.6, bg: ['#173a63', '#040914'] },
  { t: 6, layer: 'arena', m: arena, fly: [0, 0, 0, 0], glow: '#4fe0c4', bloom: 0.5, bg: ['#0d2340', '#02050b'] },
  { t: 6.5, layer: 'chart', m: stand({ x: 0.1, ny: 0.1, ry: -0.5, rx: 0.22, turn: 1.2 }), fly: [0.22, 1.6, -1.57, 0.8], glow: '#9fd0f5', bloom: 0.45, bg: ['#173a6b', '#050c1a'] },
  { t: 7, layer: 'p0', m: flat, fly: [0.16, 0.5, 0, 0.7], glow: '#9fd0f5', bloom: 0.1, bg: ['#163c74', '#040a18'] },
  { t: 7.5, layer: 'relay', m: stand({ x: 0, ny: 0.1, turn: -1, rx: 0.1 }), fly: [0.26, -1.8, 3.14, 0.9], glow: '#4fb888', bloom: 0.5, bg: ['#114a3a', '#03100c'] },
  { t: 8, layer: 'p1', m: flat, fly: [0.16, 0.5, 3.14, 0.7], glow: '#4fb888', bloom: 0.1, bg: ['#10503e', '#03110d'] },
  { t: 8.5, layer: 'dice', m: (c) => pose(0, 0.05, 0, c.wide ? 0.95 : 0.6, (c.t - 8.5) * 5, (c.t - 8.5) * 6 + c.mx * 0.3, 0), fly: [0.3, 3, 1.57, 1.5], glow: '#dd6650', bloom: 0.45, bg: ['#5c1d24', '#140508'] },
  { t: 9, layer: 'p2', m: flat, fly: [0.16, 0.5, 0, 0.7], glow: '#dd6650', bloom: 0.1, bg: ['#621f2a', '#15060a'] },
  { t: 9.5, layer: 'voyage', m: stand({ x: 0, ny: 0.1, rx: 0.15, ry: 0.2, turn: 0.8 }), fly: [0.3, -2, 0.8, 1.1], glow: '#f0b63a', bloom: 0.5, bg: ['#5a3411', '#130a04'] },
  { t: 10, layer: 'p3', m: flat, fly: [0.16, 0.5, 3.14, 0.7], glow: '#f0b63a', bloom: 0.1, bg: ['#61380f', '#140b04'] },
  { t: 11, layer: 'p4', m: flat, fly: [0.34, 2, 1.57, 1.2], glow: '#4fe0c4', bloom: 0.1, bg: ['#0f4a54', '#031014'] },
  { t: 12, layer: 'p5', m: flat, fly: [0.34, -2, -1.57, 1.2], glow: '#fff0d2', bloom: 0.1, bg: ['#34384c', '#090a10'] },
  { t: 13, layer: 'me1', m: stand({ side: 1, x: 0.425, y: -0.02, s: 0.98, ny: 0.4, ns: 0.6, spin: 0.14 }), fly: [0.36, 3.4, 0, 1.2], glow: '#ffd9a0', bloom: 0.13, cover: 0.97, bg: ['#6a4319', '#0c0a14'] },
];
BEATS.forEach((b, i) => { b.i = i + 1; b.pic = /^p\d/.test(b.layer) ? 1 : 0; b.cover ??= b.pic ? 1 : 0.72; b.hold ??= b.t % 1 ? 0.05 : 0.12; b.bg = b.bg.map(rgb); b.glow = rgb(b.glow); });

const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const rest = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 120 }) : setTimeout(r, 16)));
const MAKE = { cap: S.cap, crowd: S.crowd, tickets: S.tickets, arena: S.stadium, mandala: S.mandala, chart: S.chart, relay: S.relay, dice: S.dice, voyage: S.voyage };
const BESIDE = [['chart', 0.2, -0.5], ['relay', 0.1, 0.25], ['dice', 0, 0.2], ['voyage', 0.15, -0.2]];
const FACES = { me2: [{ face: [0.585, 0.19, 0.17, 0.13], height: 1.84 }, './img/me-2.webp'], me1: [{ face: [0.5, 0.26, 0.15, 0.17], height: 1.95 }, './img/me-1.webp'] };

// Some dots draw the shapes (count) and the rest draw the words. pics(n) and words(section) say where the page shows each of them.
// calm = the visitor asked their device for less motion: dots still gather as the page scrolls, without spinning, flying at you or drifting
export function createStory(canvas, { side, count, calm, pics, words, onFrame }) {
  const N = count, total = side * side, engine = createEngine(canvas, side, BEATS.length + 1), shapes = {};
  let dpr = 1, W = 1, H = 1, t = 0, goal = 0, vel = 0, leap = null, wake = Array.from({ length: 6 }, () => [9, 9, 0]), boom = calm ? 0.45 : 1, opened = false, mx = 0, my = 0, px = 0, py = 0, ptr = [9, 9], push = 0, pushTo = 0, hit = [0, 0, 99], waveT = 99, time = 20, busy = 0, lastMix = 0, lastSeg = 0, raf = 0, dead = false, round = 0;
  const aspect = () => W / H, wide = () => W >= 800 && W / H > 0.95, cap = () => min(devicePixelRatio || 1, W < 800 ? 2 : 1.5);

  function resize() { W = canvas.clientWidth; H = canvas.clientHeight; engine.resize(Math.round(W * dpr), Math.round(H * dpr)); }
  // on wide screens the shape a picture came from stays next to it; on narrow ones, above its name if there is room
  function beside(n, [x, , w], above) {
    const b = BESIDE[n]; if (!b) return null; const shape = shapes[b[0]] ??= MAKE[b[0]](N);
    if (!wide()) return above > 0.3 ? { shape, x: 0, y: 1 - 120 / H - above / 2, s: min(0.3, above * 0.42), rx: b[1], ry: b[2] } : null;
    const room = 2 * aspect() - w - 0.2; return { shape, x: (x > 0 ? -1 : 1) * (aspect() - room / 2 - 0.04), y: 0.04, s: min(0.74, room * 0.4), rx: b[1], ry: b[2] };
  }
  async function build(b) {
    const n = b.layer; let shape = shapes[n];
    if (b.pic) { const i = +n[1], list = pics(i); shape = S.pictures(N, await Promise.all(list.map(async (l) => ({ img: await image(l.src), rect: l.rect, round: l.round }))), beside(i, list[0].rect, list[0].above)); }
    else if (!shape) shape = shapes[n] = FACES[n] ? S.portrait(N, await image(FACES[n][1]), FACES[n][0]) : MAKE[n](N);
    engine.load(b.i, S.join(shape, b.t % 1 ? null : S.words(total - N, words(b.t), Math.round(W), Math.round(H)), total));
  }
  async function layOut(from) { const mine = ++round; for (const b of [...BEATS].sort((p, q) => abs(p.t - from) - abs(q.t - from))) { if (dead || mine !== round) return; await build(b); await rest(); } }

  let last = 0, slow = 16, frames = 0, before = null, settled = false;
  function frame(now) {
    raf = requestAnimationFrame(frame); if (document.hidden) return;
    const real = now - last, dt = min(0.05, real / 1000); last = now; if (!calm) time += dt;
    // a soft spring, so the story never starts or stops with a jerk
    if (leap) { leap.m = min(1, leap.m + dt / (calm ? 1.1 : 1.6)); t = leap.m < 0.5 ? leap.a.t : leap.b.t; vel = 0; if (leap.m === 1) leap = null; }
    else { const w = 6.5; vel += ((goal - t) * w * w - 2 * w * vel) * dt; t = clamp(t + vel * dt, 0, 13); if (abs(goal - t) < 0.0004 && abs(vel) < 0.002) { t = goal; vel = 0; } }
    const k = 1 - exp(-dt * 5);
    wake.forEach((p, j) => { const to = j ? wake[j - 1] : ptr, f = 1 - exp(-dt * (j ? 9 : 16)), x = mix(p[0], to[0], f), y = mix(p[1], to[1], f), far = Math.hypot(x - p[0], y - p[1]); p[2] = calm || far > 1 ? 0 : max(p[2] * exp(-dt * 2.6), min(1, far / max(dt, 0.001) * 0.45) * pushTo); p[0] = x; p[1] = y; });
    mx = mix(mx, calm ? 0 : px, k * 0.6); my = mix(my, calm ? 0 : py, k * 0.6); push = mix(push, pushTo, 1 - exp(-dt * 7)); hit[2] += dt; waveT += dt;
    if (opened && boom > 0) boom = max(0, boom - dt / 2.8);
    let i = BEATS.findIndex((b, j) => j === BEATS.length - 1 || t < BEATS[j + 1].t); i = min(i, BEATS.length - 2);
    const a = leap?.a ?? BEATS[i], b = leap?.b ?? BEATS[i + 1], m = leap ? leap.m : clamp((t - a.t - a.hold) / (b.t - b.hold - a.t - a.hold)), g = m * m * (3 - 2 * m), same = !leap && a.layer === b.layer;
    const c = { time, aspect: aspect(), wide: wide(), depth: engine.depth, mx, my, t }, place = (x) => x.m({ ...c, at: x.t, t: calm || leap ? x.t : t });
    const speed = i === lastSeg ? abs(m - lastMix) / max(dt, 0.001) : busy; lastMix = m; lastSeg = i; busy = mix(busy, same ? 0 : clamp(speed * 1.6), 1 - exp(-dt * 8));
    const on = (x) => (engine.ready[x.i] ? x.i : 0), pic = mix(a.pic, b.pic, g), at = (x) => { if (x.pic) return [0, 0]; const p = x.m({ ...c, at: x.t, t: x.t }); return [p[12], p[13]]; }, [pa, pb] = [at(a), at(b)];
    // once the dots have formed the words and pictures, the sharp ones take over in the same place
    const crispAt = (x) => (leap ? (x === a ? smooth(0.05, 0, m) : smooth(0.95, 1, m)) : x.t % 1 ? 0 : smooth(0.1, 0.05, abs(t - x.t)) * smooth(0.16, 0.02, boom)), crisp = max(crispAt(a), crispAt(b));
    engine.draw({
      a: on(a), b: on(b), mix: m, time, wave: 0.5 + waveT * 0.17, waveA: smooth(0, 0.4, waveT) * (1 - smooth(6, 7, waveT)), boom,
      ma: place(a), mb: place(b), fly: calm ? [b.fly[0] * 0.3, 0, b.fly[2], 0] : leap ? [0.34, b.t > a.t ? 2.6 : -2.6, b.t > a.t ? 0 : 3.14, 1] : b.fly, wake, glow: b.glow, ptr: [ptr[0], ptr[1], push * (wide() ? 1 : 0.8), 0.24], hit,
      size: Math.sqrt(90000 / N), solid: pic, cover: mix(a.cover, b.cover, g), gain: 1, show: wide() || t < 10.5 || t > 12.5 ? 1 : 1 - crisp, words: 1 - crisp, trail: !calm && busy > 0.03 ? exp(-dt * mix(40, 10, busy)) : 0,
      bloom: mix(a.bloom, b.bloom, g) * (1 + busy * 0.5), inner: a.bg[0].map((v, j) => mix(v, b.bg[0][j], g)), outer: a.bg[1].map((v, j) => mix(v, b.bg[1][j], g)), at: [mix(pa[0], pb[0], g), mix(pa[1], pb[1], g), wide() ? 2 : 1.7, 0],
    });
    onFrame(crisp, crispAt(b) > crispAt(a) ? b.t : a.t);
    frames++; if (real < 200) slow = mix(slow, real, 0.05);
    if (!settled && frames > 100 && slow > 23) { // fewer pixels on slower devices, unless that doesn't help
      if (before && slow > before.slow * 0.9) { dpr = before.dpr; settled = true; } else if (dpr > 0.7) { before = { slow, dpr }; dpr = max(0.7, dpr * 0.78); } else settled = true;
      frames = 0; slow = 16; resize();
    }
  }

  const unit = (x, y) => [(x - W / 2) / (H / 2), (H / 2 - y) / (H / 2)];
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); dead = true; });
  return {
    async start(from) {
      dpr = cap(); resize(); t = goal = from; engine.load(0, S.join(S.loose(N), null, total));
      const first = BEATS.reduce((p, q) => (q.t % 1 === 0 && abs(q.t - from) < abs(p.t - from) ? q : p));
      await build(first); raf = requestAnimationFrame((n) => { last = n; frame(n); }); setTimeout(() => { opened = true; }, 150);
      await rest(); await layOut(from);
    },
    count: N, go(x) { goal = x; },
    leap(x) { // straight from here to a section, without passing through the ones between
      const near = (v, whole) => BEATS.reduce((p, q) => ((!whole || q.t % 1 === 0) && abs(q.t - v) < abs(p.t - v) ? q : p)), a = leap ? (leap.m > 0.5 ? leap.b : leap.a) : near(t), b = near(x, true); goal = x;
      if (a !== b && abs(x - t) > 1.2) leap = { a, b, m: 0 }; else leap = null;
    }, get calm() { return calm; }, set calm(v) { calm = v; },
    point(x, y) { ptr = unit(x, y); px = clamp(ptr[0] / aspect(), -1, 1); py = clamp(-ptr[1], -1, 1); pushTo = 1; }, unpoint() { pushTo = 0; },
    burst(x, y) { const u = unit(x, y); hit = [u[0], u[1], 0]; }, wave() { waveT = 0; },
    stop() { dead = true; cancelAnimationFrame(raf); },
    async relayout() { if (dead) return; dpr = min(dpr, cap()); resize(); await layOut(t); }, resize,
    get stats() { return { t, slow, dpr, N, total, ready: [...engine.ready].join('') }; },
  };
}
