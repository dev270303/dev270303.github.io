// Pocket Universe: a quarter of a million stars on the GPU (vgpu + WebGPU), with a Canvas 2D fallback.
import { init, draw, effect, compute, storage, surface, target, sampler, frameLoop } from 'vgpu';
import { SIM, RENDER, FADE, PRESENT } from './shaders.gen.js';

const $ = (id) => document.getElementById(id);
const canvas = $('sky');
const stage = $('stage');
const MAX_WELLS = 16;
const small = Math.min(innerWidth, innerHeight) < 700 || (navigator.hardwareConcurrency || 8) <= 4;

/* ---------------- shared world state ---------------- */
const world = {
  aspect: innerWidth / innerHeight,
  wells: [],          // { x, y, vx, vy, m, s, fixed, el }
  mode: 'pull',       // pull | push | swirl
  pin: false,
  palette: 0,
  speed: 1,
  held: null,         // the well under the pointer while pressing
};

function rand(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const gauss = (r) => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2831853 * v); };

/* ---------------- scenes ---------------- */
const SCENES = {
  galaxy: { label: 'Spiral galaxy', build(n, A) {
    const r = rand(7), p = new Float32Array(n * 4), m = 0.55;
    const wells = [{ x: 0, y: 0, vx: 0, vy: 0, m, s: 0 }];
    for (let i = 0; i < n; i++) {
      const arm = i % 3, rad = 0.06 + Math.pow(r(), 0.75) * 0.95;
      const ang = arm * 2.094 + Math.log(rad) * 2.4 + gauss(r) * 0.28 / (0.6 + rad);
      const x = Math.cos(ang) * rad, y = Math.sin(ang) * rad * 0.82, d = Math.hypot(x, y) || 0.01;
      const v = Math.sqrt(m / Math.sqrt(d * d + 0.0025) ** 3 * d * d) * (0.96 + r() * 0.08);
      p.set([x, y, -y / d * v, x / d * v], i * 4);
    }
    return { p, wells };
  } },
  twins: { label: 'Colliding galaxies', build(n, A) {
    const r = rand(11), p = new Float32Array(n * 4);
    const g = [{ x: -0.75, y: -0.32, vx: 0.18, vy: 0.2, m: 0.38, s: 0, dir: 1 }, { x: 0.75, y: 0.32, vx: -0.18, vy: -0.2, m: 0.3, s: 0, dir: -1 }];
    for (let i = 0; i < n; i++) {
      const w = g[i % 2], rad = 0.04 + Math.pow(r(), 0.8) * 0.5, ang = r() * 6.2832;
      const x = Math.cos(ang) * rad, y = Math.sin(ang) * rad, v = Math.sqrt(w.m / Math.sqrt(rad * rad + 0.0025) ** 3 * rad * rad) * w.dir;
      p.set([w.x + x, w.y + y, w.vx - y / rad * v, w.vy + x / rad * v], i * 4);
    }
    return { p, wells: g.map(({ dir, ...w }) => w) };
  } },
  bang: { label: 'Big bang', build(n, A) {
    const r = rand(3), p = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const ang = r() * 6.2832, sp = 0.15 + Math.pow(r(), 0.5) * 1.1, rad = r() * 0.02;
      p.set([Math.cos(ang) * rad, Math.sin(ang) * rad, Math.cos(ang) * sp + gauss(r) * 0.05, Math.sin(ang) * sp + gauss(r) * 0.05], i * 4);
    }
    return { p, wells: [] };
  } },
  rings: { label: 'Ringed giant', build(n, A) {
    const r = rand(5), p = new Float32Array(n * 4), m = 0.5;
    for (let i = 0; i < n; i++) {
      const band = [0.32, 0.45, 0.52, 0.7, 0.78][i % 5], rad = band + gauss(r) * (i % 5 === 3 ? 0.04 : 0.012);
      const ang = r() * 6.2832, x = Math.cos(ang) * rad, y = Math.sin(ang) * rad;
      const v = Math.sqrt(m / Math.sqrt(rad * rad + 0.0025) ** 3 * rad * rad);
      p.set([x, y, -y / rad * v, x / rad * v], i * 4);
    }
    return { p, wells: [{ x: 0, y: 0, vx: 0, vy: 0, m, s: 0 }] };
  } },
  dust: { label: 'Quiet dust', build(n, A) {
    const r = rand(9), p = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) p.set([(r() * 2 - 1) * A * 1.25, (r() * 2 - 1) * 1.25, gauss(r) * 0.02, gauss(r) * 0.02], i * 4);
    return { p, wells: [] };
  } },
};

/* ---------------- wells: tiny CPU n-body, drawn as DOM glows ---------------- */
function setWells(list) {
  world.wells.forEach((w) => w.el && w.el.remove());
  world.wells = list.map((w) => ({ ...w, el: wellEl(w) }));
}
function wellEl(w) {
  const el = document.createElement('div'); el.className = 'well' + (w.m < 0 ? ' push' : w.s ? ' swirl' : '');
  $('wells').appendChild(el); return el;
}
function stepWells(dt) {
  const W = world.wells;
  for (const a of W) {
    if (a === world.held || a.fixed) continue;
    let ax = 0, ay = 0;
    for (const b of W) {
      if (a === b || b.m <= 0) continue;
      const dx = b.x - a.x, dy = b.y - a.y, r2 = dx * dx + dy * dy + 0.01, inv = 1 / Math.sqrt(r2);
      ax += dx * b.m * inv * inv * inv; ay += dy * b.m * inv * inv * inv;
    }
    a.vx += ax * dt; a.vy += ay * dt;
  }
  for (const a of W) {
    if (a === world.held || a.fixed) continue;
    a.x += a.vx * dt; a.y += a.vy * dt;
    const bx = world.aspect * 1.3;
    if (a.x > bx || a.x < -bx || a.y > 1.3 || a.y < -1.3) a.gone = true;
  }
  for (const a of W.filter((w) => w.gone)) { a.el.remove(); W.splice(W.indexOf(a), 1); }
  if (world.held) {
    const h = world.held;
    const grow = Math.min(1, (performance.now() - h.t0) / 1400);
    const base = { pull: 0.12 + 0.55 * grow, push: -(0.1 + 0.4 * grow), swirl: 0.05 + 0.15 * grow }[h.kind];
    h.m = base; h.s = h.kind === 'swirl' ? 0.25 + 0.6 * grow : 0;
    h.el.style.setProperty('--g', grow.toFixed(3));
  }
}
function placeWells() {
  const w = innerWidth, h = innerHeight;
  for (const a of world.wells) {
    const sx = (a.x / world.aspect * 0.5 + 0.5) * w, sy = (0.5 - a.y * 0.5) * h;
    const size = 14 + Math.sqrt(Math.abs(a.m)) * 46;
    a.el.style.transform = `translate(${sx - size / 2}px,${sy - size / 2}px)`;
    a.el.style.width = a.el.style.height = size + 'px';
  }
}
function wellData() {
  const f = new Float32Array(MAX_WELLS * 4);
  world.wells.slice(0, MAX_WELLS).forEach((a, i) => f.set([a.x, a.y, a.m, a.s], i * 4));
  return f;
}

/* ---------------- pointer: press and hold to bend gravity ---------------- */
const toWorld = (e) => [((e.clientX / innerWidth) * 2 - 1) * world.aspect, -((e.clientY / innerHeight) * 2 - 1)];
stage.addEventListener('pointerdown', (e) => {
  if (world.wells.length >= MAX_WELLS) world.wells.shift().el.remove();
  const [x, y] = toWorld(e);
  const w = { x, y, vx: 0, vy: 0, m: 0.1, s: 0, kind: world.mode, t0: performance.now(), last: [x, y, performance.now()] };
  w.el = wellEl({ m: world.mode === 'push' ? -1 : 1, s: world.mode === 'swirl' ? 1 : 0 }); w.el.classList.add('live');
  world.wells.push(w); world.held = w;
  stage.setPointerCapture(e.pointerId);
  $('hint').classList.add('gone');
});
stage.addEventListener('pointermove', (e) => {
  const h = world.held; if (!h) return;
  const [x, y] = toWorld(e), now = performance.now(), [lx, ly, lt] = h.last, dt = Math.max(1, now - lt) / 1000;
  h.vx = h.vx * 0.6 + ((x - lx) / dt) * 0.4; h.vy = h.vy * 0.6 + ((y - ly) / dt) * 0.4;
  h.x = x; h.y = y; h.last = [x, y, now];
});
const release = () => {
  const h = world.held; if (!h) return;
  world.held = null; h.el.classList.remove('live');
  if (!world.pin) { h.el.remove(); world.wells.splice(world.wells.indexOf(h), 1); }
  else { const sp = Math.hypot(h.vx, h.vy); if (sp > 1.5) { h.vx *= 1.5 / sp; h.vy *= 1.5 / sp; } if (h.kind !== 'pull') h.fixed = true; }
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('contextmenu', (e) => e.preventDefault());

/* ---------------- UI ---------------- */
let N = 0, engine = null;
function load(name) {
  const s = SCENES[name];
  const { p, wells } = s.build(N, world.aspect);
  const k = Math.min(1, world.aspect * 1.12), kv = 1 / Math.sqrt(k);
  if (k < 1) {
    for (let i = 0; i < p.length; i += 4) { p[i] *= k; p[i + 1] *= k; p[i + 2] *= kv; p[i + 3] *= kv; }
    wells.forEach((w) => { w.x *= k; w.y *= k; w.vx *= kv; w.vy *= kv; });
  }
  setWells(wells); engine.upload(p);
  document.querySelectorAll('[data-scene]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.scene === name));
  $('sceneName').textContent = s.label;
}
document.querySelectorAll('[data-scene]').forEach((b) => b.addEventListener('click', () => load(b.dataset.scene)));
document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
  world.mode = b.dataset.mode;
  document.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', x === b));
}));
$('pinBtn').addEventListener('click', () => { world.pin = !world.pin; $('pinBtn').setAttribute('aria-pressed', world.pin); });
$('clearBtn').addEventListener('click', () => setWells([]));
$('palBtn').addEventListener('click', () => { world.palette = 1 - world.palette; });
$('slowBtn').addEventListener('click', () => { world.speed = world.speed === 1 ? 0.25 : 1; $('slowBtn').setAttribute('aria-pressed', world.speed < 1); });
addEventListener('keydown', (e) => {
  if (e.target.closest('input,textarea')) return;
  const k = e.key.toLowerCase();
  if (k === '1') document.querySelector('[data-mode="pull"]').click();
  else if (k === '2') document.querySelector('[data-mode="push"]').click();
  else if (k === '3') document.querySelector('[data-mode="swirl"]').click();
  else if (k === 'p') $('pinBtn').click();
  else if (k === 'c') $('clearBtn').click();
  else if (k === ' ') { e.preventDefault(); $('slowBtn').click(); }
});

/* ---------------- WebGPU engine (vgpu) ---------------- */
async function gpuEngine() {
  if (!navigator.gpu || new URLSearchParams(location.search).has('cpu')) throw new Error('no webgpu');
  const gpu = await init();
  const q = +new URLSearchParams(location.search).get('n');
  N = q >= 1024 && q <= 1048576 ? Math.ceil(q / 64) * 64 : small ? 131072 : 262144;
  const glow = Math.min(0.6, 0.075 * Math.sqrt(262144 / N));
  const sky = surface(gpu, canvas, { dpr: [1, 1.25], clearColor: [0, 0, 0, 1] });
  const trail = target(gpu, { size: [sky.size[0] || 2, sky.size[1] || 2], format: 'rgba16float', clearColor: [0, 0, 0, 1] });
  const particles = storage(gpu, N * 16, 'read-write');
  const wells = storage(gpu, MAX_WELLS * 16, 'read');
  const sim = compute(gpu, SIM, { label: 'sim', set: { particles, wells, params: { dt: 0, count: N, natt: 0, aspect: 1, damp: 1, soft: 0.0025, maxSpeed: 3.2, pad: 0 } } });
  const stars = draw(gpu, { label: 'stars', shader: RENDER, blend: 'additive', set: { particles, view: { aspect: 1, size: 0.003, bright: glow, palette: 0 } } });
  const fade = draw(gpu, { label: 'fade', shader: FADE, blend: 'alpha', set: { fade: { amount: 0.16 } } });
  const present = effect(gpu, PRESENT, { set: { trail, trailSampler: sampler(gpu, { minFilter: 'linear', magFilter: 'linear' }), look: { exposure: 1.4, aspect: 1, pad0: 0, pad1: 0 } } });
  let first = true;
  sky.onResize(({ width, height }) => {
    world.aspect = width / height; trail.resize([width, height]);
    const px = (small ? 2.2 : 1.7) * 2 / height * (sky.size ? 1 : 1);
    stars.set({ view: { aspect: world.aspect, size: px, bright: glow, palette: world.palette } });
    present.set({ look: { exposure: 1.4, aspect: world.aspect, pad0: 0, pad1: 0 } });
    first = true;
  });
  let lastPal = 0, last = performance.now(), frames = 0, fpsT = last;
  frameLoop(gpu, (f) => {
    const now = performance.now(), real = Math.min(0.05, (now - last) / 1000); last = now;
    const dt = real * world.speed, sub = 2;
    for (let i = 0; i < sub; i++) stepWells(dt / sub);
    placeWells();
    wells.write(wellData());
    sim.set({ params: { dt: dt / sub, count: N, natt: Math.min(MAX_WELLS, world.wells.length), aspect: world.aspect, damp: 1, soft: 0.0025, maxSpeed: 3.2, pad: 0 } });
    if (lastPal !== world.palette) { lastPal = world.palette; stars.set({ view: { aspect: world.aspect, size: (small ? 2.2 : 1.7) * 2 / sky.size[1], bright: glow, palette: world.palette } }); }
    f.computePass((pass) => { for (let i = 0; i < sub; i++) pass.dispatch(sim, Math.ceil(N / 64)); });
    f.pass({ target: trail, clear: first ? [0, 0, 0, 1] : false }, (pass) => { pass.draw(fade); pass.draw(stars, { vertices: 6, instances: N }); });
    first = false;
    f.pass(sky, present);
    frames++; if (now - fpsT > 1000) { $('fps').textContent = Math.round(frames * 1000 / (now - fpsT)) + ' fps'; frames = 0; fpsT = now; }
  });
  return { kind: 'WebGPU', upload: (p) => { particles.write(p); first = true; } };
}

/* ---------------- Canvas 2D fallback ---------------- */
function cpuEngine() {
  N = small ? 9000 : 16000;
  const cv = $('sky2d'); cv.hidden = false; canvas.hidden = true;
  const g = cv.getContext('2d');
  let P = new Float32Array(N * 4), W, H;
  const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = cv.width = innerWidth * d; H = cv.height = innerHeight * d; world.aspect = innerWidth / innerHeight; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); };
  addEventListener('resize', size); size();
  let last = performance.now(), frames = 0, fpsT = last;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000) * world.speed; last = now;
    stepWells(dt); placeWells();
    g.fillStyle = 'rgba(3,2,8,0.2)'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    const wl = world.wells, A = world.aspect, bx = A * 1.3;
    const img = [['#3a4dff', '#ff9a4a'], ['#20c9b2', '#ff5a9a']][world.palette];
    for (let i = 0; i < N; i++) {
      const o = i * 4; let x = P[o], y = P[o + 1], vx = P[o + 2], vy = P[o + 3], ax = 0, ay = 0;
      for (const w of wl) { const dx = w.x - x, dy = w.y - y, r2 = dx * dx + dy * dy + 0.0025, inv = 1 / Math.sqrt(r2); ax += dx * w.m * inv * inv * inv - dy * w.s * inv * inv; ay += dy * w.m * inv * inv * inv + dx * w.s * inv * inv; }
      vx += ax * dt; vy += ay * dt; const sp = Math.hypot(vx, vy); if (sp > 3.2) { vx *= 3.2 / sp; vy *= 3.2 / sp; }
      x += vx * dt; y += vy * dt;
      if (x > bx) x -= 2 * bx; if (x < -bx) x += 2 * bx; if (y > 1.3) y -= 2.6; if (y < -1.3) y += 2.6;
      P[o] = x; P[o + 1] = y; P[o + 2] = vx; P[o + 3] = vy;
      g.fillStyle = sp > 0.8 ? img[1] : img[0];
      g.fillRect((x / A * 0.5 + 0.5) * W, (0.5 - y * 0.5) * H, 1.6, 1.6);
    }
    g.globalCompositeOperation = 'source-over';
    frames++; if (now - fpsT > 1000) { $('fps').textContent = Math.round(frames * 1000 / (now - fpsT)) + ' fps'; frames = 0; fpsT = now; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return { kind: 'Canvas 2D', upload: (p) => { P = p; } };
}

/* ---------------- start ---------------- */
(async () => {
  try { engine = await gpuEngine(); }
  catch (e) {
    console.info('WebGPU unavailable, using Canvas 2D:', e && e.message);
    engine = cpuEngine();
    $('gpuNote').hidden = false;
  }
  $('engine').textContent = `${N.toLocaleString()} stars · ${engine.kind}`;
  load(location.hash.slice(1) in SCENES ? location.hash.slice(1) : 'galaxy');
})();

