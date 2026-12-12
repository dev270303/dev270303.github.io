/* =========================================================
   Dev Agarwal — portfolio. One screen made of rows of data.
   A question picks a scene; a scene is drawn once onto a hidden canvas, its pixels become
   goals, and every row flies to one. The particle engine is WebGPU (js/gpu.js, built with
   vgpu from tools/gpu); browsers without WebGPU get the same thing on a 2D canvas.
   ========================================================= */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const EMAIL = 'devagarwal270303@gmail.com';

  /* ---------------- toast + copy email ---------------- */
  const toastEl = $('#toast');
  let toastT;
  const toast = (msg) => { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2400); };
  document.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-copy]')) return;
    try { await navigator.clipboard.writeText(EMAIL); toast('Email copied: ' + EMAIL); } catch { location.href = 'mailto:' + EMAIL; }
  });

  /* ---------------- questions ---------------- */
  // [scene, chip label, words that lead to it when typed]
  const QS = [
    ['home', "Who's Dev?", 'who dev name about hi hello you yourself intro'],
    ['work', 'What does he do?', 'what do job role java backend cdac c-dac work stack tech'],
    ['scale', 'How big is it?', 'big scale impact users lakh people numbers many cghs health'],
    ['bug', 'Hardest bug?', 'bug hard hardest problem debug slow fast pagination tracker ticket performance optimise optimize postgres plpgsql'],
    ['arena', '3D stadium', 'orbit arena stadium 3d three threejs webgl seat seats tickets ticketing booking booked double race concurrency transaction locking deadlock docker oracle caddy linux turnstile'],
    ['duo', 'Built for fun', 'game games fun webrtc p2p peer realtime sweet duo side project javascript'],
    ['life', 'Real-life apps', 'app apps android apk mobile phone useful real life daily problem lock door proof renew renewal expiry passport insurance reminder scam fraud sms whatsapp otp speech speak voice stroke patient hindi bol'],
    ['lab', 'Side projects', 'projects project side lab drive google clean cleaner storage beam file transfer share qr phone laptop query theatre sql visual universe galaxy webgpu gpu stars build built tools apps'],
    ['sql', 'Show me SQL', 'sql chart charts analytics spring boot jwt data dashboard api rest security'],
    ['product', 'Product sense?', 'ai llm product pm trip ml evals rice prd prompt'],
    ['path', 'His journey', 'journey education college degree experience career history btech study'],
    ['hire', 'Hire Dev', 'hire contact email mail talk available resume cv join offer interview call'],
  ];
  const cards = Object.fromEntries($$('.card').map((c) => [c.dataset.scene, c]));
  const chipsEl = $('#chips');
  chipsEl.innerHTML = QS.map(([s, label], i) => `<button class="chip" data-go="${s}"><i>${String(i + 1).padStart(2, "0")}</i>${label}</button>`).join('');
  const chips = $$('.chip', chipsEl);

  /* ---------------- engine state shared with the particle engine ---------------- */
  const state = {
    run: true, mx: -9999, my: -9999, mon: 0, monTo: 0, burst: 0, bx: 0, by: 0,
    tick(dt) {
      dt = Math.min(dt || 0.016, 0.05);
      this.burst *= Math.exp(-dt * 2.6);
      this.mon += (this.monTo - this.mon) * Math.min(1, dt * 8);
    },
  };
  const stage = $('#stage');
  let engine = null;

  /* ---------------- layout: where the answer shape goes ---------------- */
  // the answer card sits just above the question bar, however tall the bar wraps
  const askEl = $('.ask');
  const fitAsk = () => document.documentElement.style.setProperty('--ask-h', askEl.offsetHeight + 'px');
  fitAsk(); addEventListener('resize', fitAsk);
  const W = () => innerWidth, H = () => innerHeight;
  function box() {
    const c = $('.cards').getBoundingClientRect();
    if (W() >= 900) {
      const x = c.right + 50;
      return { x, y: 92, w: Math.max(200, W() - x - 40), h: Math.max(160, H() - 92 - 150) };
    }
    return { x: 18, y: 66, w: W() - 36, h: Math.max(120, c.top - 66 - 14) };
  }

  /* ---------------- scene drawing ---------------- */
  const PAL = [[233, 230, 220], [47, 211, 180], [255, 92, 84], [91, 140, 255], [242, 201, 125]];
  const C = { ink: '#e9e6dc', teal: '#2fd3b4', red: '#ff5c54', blue: '#5b8cff', amber: '#f2c97d' };
  const FONT = 'Archivo, "Arial Black", system-ui, sans-serif';
  const oc = document.createElement('canvas');
  const ctx = oc.getContext('2d', { willReadFrequently: true });

  // fit lines of text into a rectangle
  function text(lines, b, { color = C.ink, weight = 900, max = 400, gap = 0.9, colors } = {}) {
    let size = max;
    ctx.font = `${weight} ${size}px ${FONT}`;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    size = Math.min(max, size * (b.w * 0.96) / widest, b.h / (lines.length * gap + 0.1));
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lh = size * gap, top = b.y + (b.h - lh * lines.length) / 2 + lh / 2;
    lines.forEach((l, i) => { ctx.fillStyle = colors ? colors[i] : color; ctx.fillText(l, b.x + b.w / 2, top + i * lh); });
  }
  const sub = (b, fy, fh, fx = 0, fw = 1) => ({ x: b.x + b.w * fx, y: b.y + b.h * fy, w: b.w * fw, h: b.h * fh });
  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  const R = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const SCENES = {
    home: [(b) => text(['DEV', 'AGARWAL'], sub(b, 0.05, 0.9), { colors: [C.teal, C.ink], gap: 0.92 })],
    work: [(b) => {
      text(['BACKEND'], sub(b, 0.12, 0.5));
      text(['JAVA · SQL'], sub(b, 0.62, 0.22, 0.2, 0.6), { color: C.teal, weight: 800 });
    }],
    scale: [(b) => {
      text(['45L+'], sub(b, 0.02, 0.72), { color: C.teal });
      text(['PEOPLE IN THE SCHEME'], sub(b, 0.76, 0.14, 0.12, 0.76), { weight: 800 });
    }],
    bug: [
      (b) => { // before: every matching row gets worked on
        const r = R(7); ctx.fillStyle = C.red;
        const s = Math.min(b.w, b.h) * 0.92, x0 = b.x + (b.w - s) / 2, y0 = b.y + (b.h - s) / 2;
        for (let i = 0; i < 46; i++) for (let j = 0; j < 26; j++) {
          if (r() < 0.86) { rr(x0 + j * s / 26 + 1, y0 + i * s / 46 + 1, s / 26 * (0.35 + r() * 0.55), s / 46 * 0.42, 2); ctx.fill(); }
        }
      },
      (b) => { // after: only the page's ten rows
        const s = Math.min(b.w * 0.9, b.h * 1.1), rowH = b.h * 0.9 / 11, x0 = b.x + (b.w - s) / 2, y0 = b.y + b.h * 0.05;
        ctx.fillStyle = C.ink; rr(x0, y0, s, rowH * 0.55, rowH * 0.2); ctx.fill();
        ctx.fillStyle = C.teal;
        for (let i = 1; i <= 10; i++) { rr(x0, y0 + i * rowH, s * (i % 3 === 0 ? 0.82 : i % 2 ? 1 : 0.92), rowH * 0.5, rowH * 0.2); ctx.fill(); }
      },
    ],
    arena: [(b) => stadium(b, false), (b) => stadium(b, true)],
    duo: [(b) => phones(b, false), (b) => phones(b, true)],
    life: [(b) => { // real-life apps: a shield, a countdown ring, a speech bubble, a lock
      const s = Math.min(b.w / 2, b.h / 2) * 0.86, gx = b.x + (b.w - s * 2) / 2, gy = b.y + (b.h - s * 2) / 2, lw = Math.max(5, s * 0.07);
      const cell = (i, j) => ({ x: gx + i * s + s * 0.14, y: gy + j * s + s * 0.14, w: s * 0.72, h: s * 0.72 });
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      let c = cell(0, 0); ctx.fillStyle = C.teal; // shield with a tick (Proof)
      ctx.beginPath(); ctx.moveTo(c.x + c.w / 2, c.y); ctx.lineTo(c.x + c.w * 0.92, c.y + c.h * 0.16); ctx.lineTo(c.x + c.w * 0.86, c.y + c.h * 0.62);
      ctx.quadraticCurveTo(c.x + c.w * 0.72, c.y + c.h * 0.9, c.x + c.w / 2, c.y + c.h); ctx.quadraticCurveTo(c.x + c.w * 0.28, c.y + c.h * 0.9, c.x + c.w * 0.14, c.y + c.h * 0.62);
      ctx.lineTo(c.x + c.w * 0.08, c.y + c.h * 0.16); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(c.x + c.w * 0.3, c.y + c.h * 0.5); ctx.lineTo(c.x + c.w * 0.46, c.y + c.h * 0.66); ctx.lineTo(c.x + c.w * 0.72, c.y + c.h * 0.36); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      c = cell(1, 0); ctx.strokeStyle = C.amber; ctx.lineWidth = lw * 1.2; // countdown ring (Renewly)
      ctx.beginPath(); ctx.arc(c.x + c.w / 2, c.y + c.h / 2, c.w * 0.42, -Math.PI / 2, Math.PI * 1.05); ctx.stroke();
      ctx.fillStyle = C.amber; ctx.beginPath(); ctx.arc(c.x + c.w / 2, c.y + c.h / 2, c.w * 0.1, 0, 7); ctx.fill();
      c = cell(0, 1); ctx.fillStyle = C.blue; // speech bubble (Bol)
      rr(c.x, c.y + c.h * 0.08, c.w, c.h * 0.66, c.h * 0.18); ctx.fill();
      ctx.beginPath(); ctx.moveTo(c.x + c.w * 0.22, c.y + c.h * 0.7); ctx.lineTo(c.x + c.w * 0.18, c.y + c.h * 0.98); ctx.lineTo(c.x + c.w * 0.46, c.y + c.h * 0.72); ctx.fill();
      c = cell(1, 1); ctx.fillStyle = C.red; // warning triangle (Scam Shield)
      ctx.beginPath(); ctx.moveTo(c.x + c.w / 2, c.y + c.h * 0.04); ctx.lineTo(c.x + c.w, c.y + c.h * 0.94); ctx.lineTo(c.x, c.y + c.h * 0.94); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = lw; // the "!"
      ctx.beginPath(); ctx.moveTo(c.x + c.w / 2, c.y + c.h * 0.36); ctx.lineTo(c.x + c.w / 2, c.y + c.h * 0.62); ctx.stroke();
      ctx.beginPath(); ctx.arc(c.x + c.w / 2, c.y + c.h * 0.78, lw * 0.6, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
      ctx.lineCap = 'butt';
    }],
    lab: [(b) => { // four new projects: a broom, a beam, a query plan, a galaxy
      const s = Math.min(b.w / 2, b.h / 2) * 0.86, gx = b.x + (b.w - s * 2) / 2, gy = b.y + (b.h - s * 2) / 2, lw = Math.max(5, s * 0.06);
      const cell = (i, j) => ({ x: gx + i * s + s * 0.12, y: gy + j * s + s * 0.12, w: s * 0.76, h: s * 0.76 });
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      let c = cell(0, 0); ctx.strokeStyle = C.amber; ctx.lineWidth = lw * 1.4; // broom
      ctx.beginPath(); ctx.moveTo(c.x + c.w * 0.85, c.y + c.h * 0.08); ctx.lineTo(c.x + c.w * 0.42, c.y + c.h * 0.6); ctx.stroke();
      ctx.fillStyle = C.amber; ctx.beginPath(); ctx.moveTo(c.x + c.w * 0.26, c.y + c.h * 0.48); ctx.lineTo(c.x + c.w * 0.56, c.y + c.h * 0.74); ctx.lineTo(c.x + c.w * 0.34, c.y + c.h * 0.96); ctx.lineTo(c.x + c.w * 0.04, c.y + c.h * 0.74); ctx.closePath(); ctx.fill();
      c = cell(1, 0); ctx.fillStyle = C.teal; ctx.strokeStyle = C.teal; ctx.lineWidth = lw; // beam
      [[0.16, 0.82], [0.84, 0.18]].forEach(([fx, fy]) => { ctx.beginPath(); ctx.arc(c.x + c.w * fx, c.y + c.h * fy, c.w * 0.14, 0, 7); ctx.fill(); });
      ctx.setLineDash([lw * 1.2, lw * 1.1]); ctx.beginPath(); ctx.moveTo(c.x + c.w * 0.3, c.y + c.h * 0.68); ctx.lineTo(c.x + c.w * 0.7, c.y + c.h * 0.32); ctx.stroke(); ctx.setLineDash([]);
      c = cell(0, 1); ctx.fillStyle = C.blue; // query plan bars
      [1, 0.7, 0.45, 0.25].forEach((f, k) => { rr(c.x, c.y + k * c.h * 0.26, c.w * f, c.h * 0.16, c.h * 0.06); ctx.fill(); });
      c = cell(1, 1); ctx.strokeStyle = C.red; ctx.lineWidth = lw; // galaxy
      ctx.beginPath(); ctx.ellipse(c.x + c.w / 2, c.y + c.h / 2, c.w * 0.48, c.h * 0.2, -0.45, 0, 7); ctx.stroke();
      ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(c.x + c.w / 2, c.y + c.h / 2, c.w * 0.14, 0, 7); ctx.fill();
      ctx.lineCap = 'butt';
    }],
    sql: [(b) => {
      const g = sub(b, 0.08, 0.84, 0.04, 0.92), n = 9, bw = g.w / n;
      const hs = [0.32, 0.41, 0.37, 0.52, 0.48, 0.63, 0.6, 0.76, 0.9];
      ctx.fillStyle = C.blue;
      hs.forEach((h, i) => { rr(g.x + i * bw + bw * 0.16, g.y + g.h * (1 - h), bw * 0.68, g.h * h, 4); ctx.fill(); });
      ctx.strokeStyle = C.teal; ctx.lineWidth = Math.max(5, g.h * 0.018); ctx.lineJoin = 'round'; ctx.beginPath();
      hs.forEach((h, i) => {
        const win = hs.slice(Math.max(0, i - 2), i + 1), avg = win.reduce((a, v) => a + v, 0) / win.length;
        const x = g.x + (i + 0.5) * bw, y = g.y + g.h * (1 - avg) - g.h * 0.06;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      });
      ctx.stroke();
      text(['SQL'], { x: g.x, y: g.y - g.h * 0.02, w: g.w * 0.34, h: g.h * 0.3 }, { color: C.amber });
    }],
    product: [(b) => ranking(b, false), (b) => ranking(b, true)],
    path: [(b) => {
      const g = sub(b, 0.25, 0.5, 0.04, 0.92), y = g.y + g.h * 0.38, xs = [0, 0.26, 0.5, 0.74, 1].map((f) => g.x + g.w * f);
      ctx.strokeStyle = C.ink; ctx.lineWidth = Math.max(4, g.h * 0.025); ctx.beginPath(); ctx.moveTo(xs[0], y); ctx.lineTo(xs[4], y); ctx.stroke();
      const rad = Math.max(10, g.h * 0.075);
      xs.forEach((x, i) => { ctx.fillStyle = i === 4 ? C.teal : C.ink; ctx.beginPath(); ctx.arc(x, y, i === 4 ? rad * 1.5 : rad, 0, 7); ctx.fill(); });
      ctx.strokeStyle = C.teal; ctx.lineWidth = Math.max(3, rad * 0.3); ctx.beginPath(); ctx.arc(xs[4], y, rad * 2.4, 0, 7); ctx.stroke();
      const labels = ['2020', '2024', '2026', 'AI', 'NOW'], fs = Math.min(g.h * 0.16, g.w / 17);
      ctx.font = `900 ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      labels.forEach((l, i) => { const hw = ctx.measureText(l).width / 2; ctx.fillStyle = i === 4 ? C.teal : C.ink; ctx.fillText(l, Math.min(Math.max(xs[i], g.x + hw), g.x + g.w - hw), y + rad * 2.9); });
    }],
    hire: [(b) => text(["LET'S", 'TALK'], sub(b, 0.06, 0.88), { colors: [C.ink, C.teal] })],
    unknown: [(b) => text(['0 ROWS'], sub(b, 0.2, 0.6), { color: C.red })],
  };
  // the stadium from above: two tiers of 24 sections. One section is fought over (red), then safely held (teal).
  function stadium(b, fixed) {
    const w = Math.min(b.w * 0.98, b.h * 1.45), h = Math.min(b.h * 0.96, w * 0.78), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const at = (k, a) => { // a point on a rounded-rectangle ring, k = 1 at the outer edge
      const c = Math.cos(a), s = Math.sin(a), p = (v) => Math.sign(v) * Math.abs(v) ** 0.62;
      return [cx + p(c) * k * w / 2, cy + p(s) * k * h / 2];
    };
    const sec = Math.PI * 2 / 24, mine = 19;
    const tier = (from, to, rows) => {
      const step = (to - from) / rows;
      ctx.lineWidth = Math.max(2, step * h / 2 * 0.6);
      for (let i = 0; i < 24; i++) {
        ctx.strokeStyle = i === mine ? (fixed ? C.teal : C.red) : C.ink;
        for (let r = 0; r < rows; r++) {
          ctx.beginPath();
          for (let q = 0; q <= 8; q++) ctx.lineTo(...at(from + (r + 0.5) * step, (i + 0.1 + 0.8 * q / 8) * sec));
          ctx.stroke();
        }
      }
    };
    tier(0.8, 1, 3); tier(0.53, 0.76, 4);
    const pw = w * 0.4, ph = h * 0.36, x = cx - pw / 2, y = cy - ph / 2; // the pitch
    ctx.strokeStyle = C.blue; ctx.lineWidth = Math.max(3, h * 0.012);
    ctx.strokeRect(x, y, pw, ph);
    ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, y + ph); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, ph * 0.2, 0, 7); ctx.stroke();
    [x, x + pw * 0.86].forEach((gx) => ctx.strokeRect(gx, cy - ph * 0.28, pw * 0.14, ph * 0.56));
  }
  function phones(b, fixed) {
    const ph = Math.min(b.h * 0.8, b.w * 0.5), pw = ph * 0.52, y = b.y + (b.h - ph) / 2;
    const xl = b.x + b.w * 0.06, xr = b.x + b.w * 0.94 - pw, lw = Math.max(5, pw * 0.07);
    ctx.strokeStyle = C.ink; ctx.lineWidth = lw;
    [xl, xr].forEach((x) => { rr(x, y, pw, ph, pw * 0.16); ctx.stroke(); ctx.fillStyle = C.ink; rr(x + pw * 0.35, y + ph * 0.06, pw * 0.3, lw * 0.7, lw); ctx.fill(); });
    const a = xl + pw + lw * 2, z = xr - lw * 2, my = y + ph / 2;
    ctx.lineWidth = lw * 1.3; ctx.strokeStyle = fixed ? C.teal : C.red;
    ctx.setLineDash(fixed ? [] : [lw * 2.2, lw * 1.6]);
    ctx.beginPath();
    if (fixed) { ctx.moveTo(a, my); ctx.lineTo(z, my); } else { ctx.moveTo(a, my); ctx.lineTo(a + (z - a) * 0.38, my); ctx.moveTo(a + (z - a) * 0.62, my); ctx.lineTo(z, my); }
    ctx.stroke(); ctx.setLineDash([]);
    const mid = (a + z) / 2, k = Math.min(ph * 0.1, (z - a) * 0.12);
    if (fixed) {
      ctx.fillStyle = C.teal; [0.22, 0.5, 0.78].forEach((f) => { ctx.beginPath(); ctx.arc(a + (z - a) * f, my - k * 1.5, k * 0.45, 0, 7); ctx.fill(); });
    } else {
      ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(mid - k, my - k); ctx.lineTo(mid + k, my + k); ctx.moveTo(mid + k, my - k); ctx.lineTo(mid - k, my + k); ctx.stroke();
    }
    // a seat in each phone: same player, same seat
    ctx.fillStyle = fixed ? C.teal : C.ink;
    [xl, xr].forEach((x) => { ctx.beginPath(); ctx.arc(x + pw / 2, y + ph * 0.5, pw * 0.16, 0, 7); ctx.fill(); });
  }
  function ranking(b, fixed) {
    const g = sub(b, 0.06, 0.88, 0.04, 0.92), n = 5, rowH = g.h / n, budget = g.x + g.w * 0.55;
    const v = fixed ? [0.46, 0.38, 0.5, 0.96, 0.9] : [0.96, 0.9, 0.84, 0.46, 0.38];
    v.forEach((f, i) => { ctx.fillStyle = f > 0.55 ? C.red : C.teal; rr(g.x, g.y + i * rowH + rowH * 0.18, g.w * f, rowH * 0.5, rowH * 0.18); ctx.fill(); });
    ctx.strokeStyle = C.amber; ctx.lineWidth = Math.max(4, g.w * 0.008); ctx.setLineDash([12, 10]);
    ctx.beginPath(); ctx.moveTo(budget, g.y - rowH * 0.1); ctx.lineTo(budget, g.y + g.h); ctx.stroke(); ctx.setLineDash([]);
  }

  /* ---------------- scene → goals ---------------- */
  let N = 0, goals = null, lastX = null, ambient = null;
  function makeAmbient() {
    ambient = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { ambient[i * 2] = Math.random() * W(); ambient[i * 2 + 1] = Math.random() * H(); }
  }
  function sample(drawFn) {
    const w = W(), h = H();
    if (oc.width !== w || oc.height !== h) { oc.width = w; oc.height = h; }
    ctx.clearRect(0, 0, w, h);
    drawFn(box());
    const data = ctx.getImageData(0, 0, w, h).data;
    const xs = [], ys = [], ids = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4;
      if (data[k + 3] < 150) continue;
      let best = 0, bd = 1e9;
      for (let p = 0; p < PAL.length; p++) { const d = (data[k] - PAL[p][0]) ** 2 + (data[k + 1] - PAL[p][1]) ** 2 + (data[k + 2] - PAL[p][2]) ** 2; if (d < bd) { bd = d; best = p; } }
      xs.push(x); ys.push(y); ids.push(best);
    }
    return { xs, ys, ids };
  }
  function apply(pts) {
    const P = pts.xs.length;
    const F = Math.min(Math.floor(N * 0.86), P * 3);
    // pick F target points (with jittered repeats when the shape is thin)
    const tx = new Float32Array(F), ty = new Float32Array(F), tc = new Uint8Array(F);
    const order = new Uint32Array(P); for (let i = 0; i < P; i++) order[i] = i;
    for (let i = P - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = order[i]; order[i] = order[j]; order[j] = t; }
    for (let i = 0; i < F; i++) {
      const s = order[i % P], rep = i >= P;
      tx[i] = pts.xs[s] + 0.5 + (rep ? (Math.random() - 0.5) * 1.6 : 0); ty[i] = pts.ys[s] + 0.5 + (rep ? (Math.random() - 0.5) * 1.6 : 0); tc[i] = pts.ids[s];
    }
    // pair rows with targets left to right, so they travel in sweeps rather than criss-crossing
    const ti = [...Array(F).keys()].sort((a, b) => tx[a] + ty[a] * 0.15 - tx[b] - ty[b] * 0.15);
    const pi = [...Array(N).keys()].map((i) => [i, lastX[i] + (Math.random() - 0.5) * 120]).sort((a, b) => a[1] - b[1]);
    const chosen = new Uint8Array(N);
    const step = N / Math.max(1, F);
    for (let k = 0; k < F; k++) {
      const i = pi[Math.min(N - 1, Math.floor(k * step))][0];
      if (chosen[i]) continue;
      chosen[i] = 1;
      const t = ti[k];
      goals.set([tx[t], ty[t], tc[t], 1], i * 4); lastX[i] = tx[t];
    }
    for (let i = 0; i < N; i++) if (!chosen[i]) {
      goals.set([ambient[i * 2], ambient[i * 2 + 1], Math.random() < 0.05 ? 1 : 5, 0], i * 4); lastX[i] = ambient[i * 2];
    }
    engine.setGoals(goals);
  }
  let lastMs = 0;
  function form(drawFn, burst = 0.55) {
    if (!engine) return;
    const t0 = performance.now();
    apply(sample(drawFn));
    lastMs = performance.now() - t0;
    const b = box();
    state.bx = b.x + b.w / 2; state.by = b.y + b.h / 2; state.burst = Math.max(state.burst, burst);
    paintLive();
  }

  /* ---------------- live status line ---------------- */
  const liveEl = $('#live');
  function paintLive() {
    const n = N.toLocaleString('en-IN');
    liveEl.innerHTML = `<b>${n}</b> rows · ${engine.kind === 'webgpu' ? 'WebGPU' : 'canvas'} · last query ${lastMs.toFixed(1)} ms`;
    $$('.n-rows').forEach((el) => { el.textContent = n; });
  }

  /* ---------------- showing an answer ---------------- */
  let current = 'home', phaseT = null, typing = false;
  function show(scene, { fromTour = false } = {}) {
    current = scene;
    Object.entries(cards).forEach(([k, c]) => { const on = k === scene; c.classList.toggle('on', on); if (k === 'unknown') c.hidden = !on; });
    if (cards[scene]) cards[scene].scrollTop = 0;
    chips.forEach((c) => { const on = c.dataset.go === scene; c.setAttribute('aria-current', String(on)); if (on && chipsEl.scrollWidth > chipsEl.clientWidth) chipsEl.scrollTo({ left: c.offsetLeft - chipsEl.clientWidth / 2 + c.offsetWidth / 2, behavior: 'smooth' }); });
    const phases = SCENES[scene] || SCENES.unknown;
    clearTimeout(phaseT);
    form(phases[0]);
    if (phases[1]) phaseT = setTimeout(() => { if (current === scene && !typing) form(phases[1], 0.25); }, 2200);
    if (!fromTour) stopTour();
  }

  /* ---------------- the self-running tour ---------------- */
  let tourT = null, touring = true;
  const tourMs = (s) => (SCENES[s] && SCENES[s][1] ? 9000 : 7000);
  function scheduleTour() {
    if (!touring) return;
    const i = QS.findIndex(([s]) => s === current);
    const next = QS[(i + 1) % QS.length][0];
    chips.forEach((c) => c.classList.remove('next'));
    const chip = chips.find((c) => c.dataset.go === next);
    const ms = tourMs(current);
    chip.style.setProperty('--tour', ms + 'ms');
    void chip.offsetWidth; chip.classList.add('next');
    tourT = setTimeout(() => { show(next, { fromTour: true }); scheduleTour(); }, ms);
  }
  function stopTour() { touring = false; clearTimeout(tourT); chips.forEach((c) => c.classList.remove('next')); }

  // reading or opening something inside a card stops the tour, so it isn't pulled away
  ['pointerdown', 'click', 'wheel'].forEach((t) => $('.cards').addEventListener(t, stopTour, { passive: true }));

  chipsEl.addEventListener('click', (e) => { const c = e.target.closest('[data-go]'); if (c) show(c.dataset.go); });

  /* ---------------- ask box: type, and the rows spell it; enter to search ---------------- */
  const qi = $('#qi'), qForm = $('#q');
  let typeT = null;
  qi.addEventListener('input', () => {
    stopTour();
    clearTimeout(typeT);
    typeT = setTimeout(() => {
      const v = qi.value.trim().toUpperCase();
      typing = !!v;
      if (v) form((b) => text([v], { x: b.x, y: b.y + b.h * 0.25, w: b.w, h: b.h * 0.5 }, { color: C.amber, max: 260 }), 0.2);
      else show(current);
    }, 70);
  });
  qForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const words = qi.value.toLowerCase().match(/[a-z0-9-]+/g) || [];
    typing = false;
    if (!words.length) return;
    let best = null, score = 0;
    QS.forEach(([s, , kw]) => {
      const list = kw.split(' ');
      const sc = words.reduce((a, w) => a + (list.includes(w) ? 2 : list.some((k) => k.startsWith(w) && w.length > 2) ? 1 : 0), 0);
      if (sc > score) { score = sc; best = s; }
    });
    if (best) show(best);
    else { $('#asked').textContent = '"' + qi.value.trim() + '"'; show('unknown'); }
    qi.value = ''; qi.blur();
  });
  addEventListener('keydown', (e) => {
    if (document.activeElement === qi) return;
    const n = +e.key; if (n >= 1 && n <= QS.length) return show(QS[n - 1][0]);
    const i = QS.findIndex(([s]) => s === current);
    if (e.key === 'ArrowRight') show(QS[(i + 1) % QS.length][0]);
    if (e.key === 'ArrowLeft') show(QS[(i - 1 + QS.length) % QS.length][0]);
  });

  /* ---------------- pointer: rows move out of the way; a tap sends a ripple ---------------- */
  addEventListener('pointermove', (e) => { state.mx = e.clientX; state.my = e.clientY; state.monTo = 1; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { state.monTo = 0; });
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') state.monTo = 0; });
  addEventListener('pointerdown', (e) => {
    state.mx = e.clientX; state.my = e.clientY; state.monTo = 1;
    if (e.target === stage || e.target === document.body) { state.bx = e.clientX; state.by = e.clientY; state.burst = 0.9; }
  });
  document.addEventListener('visibilitychange', () => { state.run = !document.hidden; });

  /* ---------------- resize: re-form the current answer ---------------- */
  let rzT;
  addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (!engine) return; makeAmbient(); show(current, { fromTour: touring }); }, 180); });

  /* ---------------- 2D-canvas engine for browsers without WebGPU ---------------- */
  function cpuEngine(canvas, count) {
    const g2 = canvas.getContext('2d');
    const pos = new Float32Array(count * 2), vel = new Float32Array(count * 2), col = new Float32Array(count * 4), seed = new Float32Array(count);
    let goal = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) { pos[i * 2] = Math.random() * W(); pos[i * 2 + 1] = Math.random() * H(); col.set([140, 142, 150, 0], i * 4); seed[i] = Math.random(); }
    const pal = [...PAL, [140, 143, 153]];
    let dpr = 1, last = performance.now();
    const size = () => { dpr = Math.min(devicePixelRatio || 1, 1.5); canvas.width = W() * dpr; canvas.height = H() * dpr; };
    size(); addEventListener('resize', size);
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
      if (!state.run) return;
      state.tick(dt);
      const t = now / 1000;
      g2.setTransform(dpr, 0, 0, dpr, 0, 0);
      g2.globalCompositeOperation = 'source-over'; g2.fillStyle = '#0a0c10'; g2.fillRect(0, 0, W(), H());
      g2.globalCompositeOperation = 'lighter';
      for (let i = 0; i < count; i++) {
        const f = goal[i * 4 + 3] > 0.5, h = seed[i];
        let gx = goal[i * 4], gy = goal[i * 4 + 1];
        if (!f) { gx += Math.sin(t * 0.35 + h * 60) * 10; gy += Math.cos(t * 0.27 + h * 50) * 7; }
        const k = (f ? 46 : 5) * (0.55 + h * 0.9), d = f ? 9.5 : 3.2;
        let ax = (gx - pos[i * 2]) * k - vel[i * 2] * d, ay = (gy - pos[i * 2 + 1]) * k - vel[i * 2 + 1] * d;
        const dx = pos[i * 2] - state.mx, dy = pos[i * 2 + 1] - state.my, dl = Math.hypot(dx, dy);
        if (state.mon > 0.01 && dl < 120 && dl > 0.001) { const q = (1 - dl / 120) ** 2 * 14000 * state.mon / dl; ax += dx * q; ay += dy * q; }
        if (state.burst > 0.01) {
          const qx = pos[i * 2] - state.bx, qy = pos[i * 2 + 1] - state.by, ql = Math.max(Math.hypot(qx, qy), 1);
          ax += ((-qy / ql) * (0.6 + h) + (qx / ql) * (h - 0.4)) * 2600 * state.burst; ay += ((qx / ql) * (0.6 + h) + (qy / ql) * (h - 0.4)) * 2600 * state.burst;
        }
        vel[i * 2] += ax * dt; vel[i * 2 + 1] += ay * dt; pos[i * 2] += vel[i * 2] * dt; pos[i * 2 + 1] += vel[i * 2 + 1] * dt;
        const p = pal[goal[i * 4 + 2] | 0], bl = 1 - Math.exp(-dt * 5), j = i * 4;
        col[j] += (p[0] - col[j]) * bl; col[j + 1] += (p[1] - col[j + 1]) * bl; col[j + 2] += (p[2] - col[j + 2]) * bl; col[j + 3] += ((f ? 1 : 0) - col[j + 3]) * (1 - Math.exp(-dt * 3.5));
        const fm = col[j + 3], br = (0.16 + (h > 0.93 ? 0.35 : 0)) * (1 - fm) + 0.95 * fm;
        g2.fillStyle = `rgb(${col[j] * br | 0},${col[j + 1] * br | 0},${col[j + 2] * br | 0})`;
        const w = 4 + h * 7 - fm * (2 + h * 7), hh = 1.5 + fm;
        g2.fillRect(pos[i * 2] - w / 2, pos[i * 2 + 1] - hh / 2, w, hh);
      }
    }
    requestAnimationFrame(frame);
    return { count, kind: 'canvas', setGoals(g) { goal = g; } };
  }

  /* ---------------- start ---------------- */
  async function start() {
    const area = W() * H();
    let eng = null;
    if ('gpu' in navigator && !/engine=canvas/.test(location.search)) { // ?engine=canvas forces the fallback, for testing
      try {
        const m = await import('./gpu.js');
        eng = await m.createEngine(stage, Math.round(Math.min(26000, Math.max(9000, area / 42))), state);
      } catch (e) { eng = null; }
    }
    engine = eng || cpuEngine(stage, Math.round(Math.min(3600, Math.max(1600, area / 320))));
    N = engine.count;
    goals = new Float32Array(N * 4); lastX = new Float32Array(N); makeAmbient();
    for (let i = 0; i < N; i++) lastX[i] = ambient[i * 2];
    // the letters need the font: wait for it briefly, form, then re-form once it arrives
    if (document.fonts) await Promise.race([document.fonts.load('900 80px Archivo'), new Promise((r) => setTimeout(r, 900))]);
    show('home', { fromTour: true });
    if (document.fonts) document.fonts.ready.then(() => { if (current === 'home') show('home', { fromTour: touring }); });
    setTimeout(scheduleTour, 600);
  }
  cards.home.classList.add('on');
  chips[0].setAttribute('aria-current', 'true');
  start();
})();
