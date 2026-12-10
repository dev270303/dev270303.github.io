/* =========================================================
   Dev Agarwal — portfolio behaviour. Plain JS, no libraries, loaded with defer:
   the page is fully readable before this runs. The WebGPU hero (js/gpu.js, built
   from tools/gpu with vgpu) is fetched only after the page has painted.
   ========================================================= */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = false; // motion is always on, whatever the system setting
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const EMAIL = 'devagarwal270303@gmail.com';
  const RESUME = 'https://drive.google.com/file/d/1lDykza72EnBIAbg-X-nSPPETzi4gqIjA/view?usp=sharing';

  /* ---------------- toast + copy email ---------------- */
  const toastEl = $('#toast');
  let toastT;
  const toast = (msg) => {
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2600);
  };
  async function copyEmail() {
    try { await navigator.clipboard.writeText(EMAIL); toast('COMMIT; email copied'); }
    catch { location.href = 'mailto:' + EMAIL; }
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-copy]')) copyEmail(); });

  /* ---------------- live query plan: this page's real load timings ---------------- */
  const ms = (v) => (Math.round(v * 100) / 100).toFixed(2) + ' ms';
  const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  if (nav && nav.responseStart > 0) $('#t-plan').textContent = ms(nav.responseStart);
  const setPaint = (v) => { $('#t-exec').textContent = ms(v); };
  const fcp = performance.getEntriesByName && performance.getEntriesByName('first-contentful-paint')[0];
  if (fcp) setPaint(fcp.startTime);
  else if ('PerformanceObserver' in window) {
    try {
      new PerformanceObserver((list) => {
        const e = list.getEntriesByName('first-contentful-paint')[0]; if (e) setPaint(e.startTime);
      }).observe({ type: 'paint', buffered: true });
    } catch { /* old browser */ }
  }
  // browsers without paint timing: report DOM ready instead, and say so
  addEventListener('load', () => setTimeout(() => {
    if ($('#t-exec').textContent !== '—' || !nav) return;
    const n = performance.getEntriesByType('navigation')[0];
    $('#t-exec').textContent = ms(n.domContentLoadedEventEnd);
    $('.plan figcaption').innerHTML = $('.plan figcaption').innerHTML.replace('first paint', 'DOM ready');
  }, 0), { once: true });

  /* ---------------- IST clock ---------------- */
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
  const tick = () => { $('#clock').textContent = fmt.format(new Date()) + ' IST'; };
  tick(); setInterval(tick, 30000);

  /* ---------------- top bar: dark over dark sections, paper over paper ---------------- */
  const bar = $('#bar'), nums = $('.nums'), contact = $('#contact');
  let queued = false;
  function paintBar() {
    queued = false;
    const h = bar.offsetHeight;
    const dark = nums.getBoundingClientRect().bottom > h || contact.getBoundingClientRect().top < h;
    bar.classList.toggle('dark', scrollY > 8 && dark);
    bar.classList.toggle('solid', !dark);
  }
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(paintBar); } }, { passive: true });
  paintBar();

  /* ---------------- current section + current case ---------------- */
  const navLinks = $$('[data-nav]');
  const secObs = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (en.isIntersecting) navLinks.forEach((a) => a.classList.toggle('on', a.dataset.nav === en.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  $$('[data-sec]').forEach((s) => secObs.observe(s));
  const tabs = $$('.case-tabs a');
  const caseObs = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (en.isIntersecting) tabs.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + en.target.id));
  }), { rootMargin: '-40% 0px -55% 0px' });
  $$('.case').forEach((c) => caseObs.observe(c));

  /* ---------------- case diagrams (before → after), drawn from data ---------------- */
  // ✕ marks the defect, ✓ the corrected step: shape and colour both carry the meaning.
  const DIA = {
    tracker: {
      before: ['Request: page 1, 10 rows', 'Read every matching ticket', '✕ Join + format all of them', 'Keep 10, throw the rest away'],
      after: ['Request: page 1, 10 rows', 'Filter + page on indexed columns', 'Just 10 ticket IDs', '✓ Join + format only those 10'],
    },
    duo: {
      before: ['Wi-Fi drops for a second', 'Signalling reconnects', "PeerJS fires 'open' again", '✕ Second join: "room full"', 'Guest dropped mid-game'],
      after: ['Wi-Fi drops for a second', 'Link redials with its token', 'Host gives back the same seat', 'Missed moves are replayed', '✓ The game carries on'],
    },
    analytics: {
      before: ['Chart: trailing-12-month revenue', 'Query hidden in the code', '✕ Trust it, or ask a developer'],
      after: ['Chart: trailing-12-month revenue', 'Click Show SQL', 'The exact versioned query', '✓ Anyone can check the number'],
    },
    trip: {
      before: ['Family sets a budget', 'Ranking favours big chains', '✕ Top results are over budget'],
      after: ['Family sets a budget', 'Budget-fit re-ranking on', '✓ Top results fit the budget', 'LLM explains, a human reviews'],
    },
  };
  const C = { ink: '#14161B', dim: '#868B97', rule: '#D9D6CC', red: '#D8443B', redBg: '#FBE9E7', teal: '#0E8F7A', tealBg: '#E3F4F0', box: '#FFFFFF' };
  const xml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function wrap(s, n = 24) {
    const out = []; let line = '';
    s.split(' ').forEach((w) => { if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); });
    out.push(line); return out;
  }
  function svgFor(d, title) {
    const W = 480, BW = 214, BH = 58, GAP = 24, TOP = 58, cols = [[14, 'BEFORE', d.before, C.red], [252, 'AFTER', d.after, C.teal]];
    const rows = Math.max(d.before.length, d.after.length);
    const H = TOP + rows * BH + (rows - 1) * GAP + 22;
    let i = 0, g = '';
    cols.forEach(([x, head, steps, col]) => {
      g += `<text x="${x}" y="34" font-family="var(--mono)" font-size="15" font-weight="600" letter-spacing="1.5" fill="${col}">${head}</text>`;
      steps.forEach((s, k) => {
        const y = TOP + k * (BH + GAP);
        const bad = s.startsWith('✕'), good = s.startsWith('✓');
        const stroke = bad ? C.red : good ? C.teal : C.rule, fill = bad ? C.redBg : good ? C.tealBg : C.box;
        const lines = wrap(s);
        const ty = y + BH / 2 - (lines.length - 1) * 9.5 + 6;
        let t = lines.map((l, j) => `<tspan x="${x + BW / 2}" y="${ty + j * 19}">${xml(l)}</tspan>`).join('');
        let arrow = '';
        if (k < steps.length - 1) {
          const ax = x + BW / 2, y1 = y + BH + 3, y2 = y + BH + GAP - 4;
          arrow = `<path d="M${ax} ${y1}V${y2}M${ax - 5} ${y2 - 6}L${ax} ${y2}L${ax + 5} ${y2 - 6}" stroke="${C.dim}" stroke-width="1.6" fill="none"/>`;
        }
        g += `<g class="st" style="transition-delay:${(i++) * 70}ms"><rect x="${x}" y="${y}" width="${BW}" height="${BH}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="${bad || good ? 2 : 1.3}"/>` +
          `<text text-anchor="middle" font-family="var(--sans)" font-size="16.5" font-weight="${bad || good ? 600 : 450}" fill="${C.ink}">${t}</text>${arrow}</g>`;
      });
    });
    g += `<line x1="240" y1="18" x2="240" y2="${H - 10}" stroke="${C.rule}" stroke-dasharray="3 5"/>`;
    const label = `${title}. Before: ${d.before.join(', then ')}. After: ${d.after.join(', then ')}.`;
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${xml(label)}"><title>${xml(title)}</title><rect width="${W}" height="${H}" fill="#FBFAF6"/>${g}</svg>`;
  }
  const diaObs = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.remove('wait'); diaObs.unobserve(en.target); }
  }), { rootMargin: '0px 0px -15% 0px' });
  $$('[data-dia]').forEach((f) => {
    const d = DIA[f.dataset.dia]; if (!d) return;
    f.insertAdjacentHTML('afterbegin', svgFor(d, f.querySelector('figcaption').textContent));
    if (!reduce && f.getBoundingClientRect().top > innerHeight) { f.classList.add('wait'); diaObs.observe(f); }
  });

  /* ---------------- reveal on scroll (only for things below the fold) ---------------- */
  if (!reduce && 'IntersectionObserver' in window) {
    const rvObs = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('in'); rvObs.unobserve(en.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    $$('.sh, .case-h, .case-txt, .gl-c, .ix-g, .num, .cta, .ct-row').forEach((el) => {
      if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('rv'); rvObs.observe(el); }
    });
  }

  /* ---------------- command menu: Ctrl/⌘+K or / ---------------- */
  const go = (sel) => () => $(sel).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  const open = (u) => () => window.open(u, '_blank', 'noopener');
  const CMDS = [
    ['Case 01 · CGHS Issue Tracker', 'sql postgres plpgsql pagination performance java c-dac', go('#case-tracker')],
    ['Case 02 · Sweet Duo', 'webrtc realtime peerjs javascript games reconnect', go('#case-duo')],
    ['Case 03 · Analytics Platform', 'spring boot jwt security sql api java', go('#case-analytics')],
    ['Case 04 · AI Trip Assistant', 'ai llm product evals rice prd', go('#case-trip')],
    ['Journey', 'experience career c-dac education git log', go('#log')],
    ['Skills', 'stack index tech', go('#index')],
    ['Copy email', 'contact mail hire', copyEmail],
    ['Open resume (PDF)', 'cv resume', open(RESUME)],
    ['LinkedIn', 'social profile', open('https://www.linkedin.com/in/dev-agarwal-901755199/')],
    ['GitHub', 'code repos', open('https://github.com/dev270303')],
  ];
  const dlg = $('#cmd'), q = $('#cmd-q'), ul = $('#cmd-list'), btn = $('#cmd-open');
  let shown = [], sel = 0;
  function draw() {
    const t = q.value.trim().toLowerCase();
    shown = CMDS.filter(([l, k]) => !t || (l + ' ' + k).toLowerCase().includes(t));
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    ul.innerHTML = shown.length
      ? shown.map(([l], i) => `<li role="option" data-i="${i}" aria-selected="${i === sel}">${xml(l)}<span>${i === sel ? 'enter' : ''}</span></li>`).join('')
      : '<li aria-disabled="true">No match. Try "sql" or "email".</li>';
  }
  function run(i) { const c = shown[i]; if (!c) return; dlg.close(); c[2](); }
  function openCmd() { if (dlg.open) return; q.value = ''; sel = 0; draw(); dlg.showModal(); q.focus(); }
  if (typeof dlg.showModal === 'function') {
    btn.hidden = false;
    if (/Mac|iP/.test(navigator.platform)) btn.firstElementChild.textContent = '⌘';
    btn.addEventListener('click', openCmd);
    q.addEventListener('input', () => { sel = 0; draw(); });
    q.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % Math.max(1, shown.length); draw(); }
      if (e.key === 'Enter') { e.preventDefault(); run(sel); }
    });
    ul.addEventListener('click', (e) => { const li = e.target.closest('[data-i]'); if (li) run(+li.dataset.i); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    addEventListener('keydown', (e) => {
      const typing = /INPUT|TEXTAREA/.test(document.activeElement.tagName);
      if ((e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) { e.preventDefault(); openCmd(); }
    });
  }

  /* ---------------- WebGPU hero (vgpu), after first paint ---------------- */
  const hero = $('#top'), canvas = $('#gpu');
  const state = { run: true, over: false, px: -999, py: -999, scroll: 0, still: reduce }; // reduced motion: a still frame
  const saveData = navigator.connection && navigator.connection.saveData;
  function bootGpu() {
    import('./gpu.js').then((m) => m.start(canvas, state)).then(() => {
      hero.classList.add('gpu-on');
      if (fine) $('#hint').hidden = false;
      let visible = true;
      const sync = () => { state.run = visible && !document.hidden; };
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; sync(); }).observe(hero);
      document.addEventListener('visibilitychange', sync);
      hero.addEventListener('pointermove', (e) => {
        const r = canvas.getBoundingClientRect(); state.px = e.clientX - r.left; state.py = e.clientY - r.top; state.over = true;
      });
      hero.addEventListener('pointerleave', () => { state.over = false; });
      addEventListener('scroll', () => { state.scroll = scrollY; }, { passive: true });
    }).catch(() => { /* no adapter or blocked: the CSS rows stay, which is the designed fallback */ });
  }
  if ('gpu' in navigator && !saveData) {
    const later = () => ('requestIdleCallback' in window ? requestIdleCallback(bootGpu, { timeout: 1500 }) : setTimeout(bootGpu, 300));
    if (document.readyState === 'complete') later(); else addEventListener('load', later, { once: true });
  }
})();
