/* =========================================================
   Dev Agarwal — portfolio · motion & behaviour
   Plain JS + GSAP/ScrollTrigger. No build step: edit and push.
   ========================================================= */
(() => {
  'use strict';
  window.__ready = true;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const root = document.documentElement;
  const hasGSAP = !!(window.gsap && window.ScrollTrigger);
  if (!hasGSAP) root.classList.remove('js');
  // the visitor's own switch (saved) wins; otherwise follow the system setting
  const pref = root.classList.contains('force-motion') ? 'on' : root.classList.contains('no-motion') ? 'off' : null;
  const reduce = pref ? pref === 'off' : matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sw = document.getElementById('motion-sw');
  sw.textContent = 'motion: ' + (reduce ? 'off' : 'on');
  sw.setAttribute('aria-pressed', String(!reduce));
  sw.addEventListener('click', () => {
    try { localStorage.setItem('motion', reduce ? 'on' : 'off'); } catch (e) { /* private mode */ }
    location.reload();
  });
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const motion = hasGSAP && !reduce;
  if (hasGSAP) gsap.registerPlugin(ScrollTrigger);

  /* ---------------- data ---------------- */
  const EMAIL = 'devagarwal270303@gmail.com';
  const CERT = 'https://drive.google.com/file/d/1wmG7puOSCis3WYYdMoatu_PB_ZMCSQkz/view?usp=sharing';

  const PROJECTS = [
    {
      id: 'tracker', short: 'Issue Tracker', title: 'CGHS Issue Tracker', k: 'At C-DAC · Ticketing',
      type: 'Ticketing · Java, PL/pgSQL', status: 'internal', live: false,
      url: 'internal · C-DAC CGHS portal', img: './img/cghs-flow.webp',
      metrics: [['10,000+', 'users'], ['5', 'roles'], ['6', 'desks']],
      tags: ['Java', 'JSP', 'PostgreSQL', 'PL/pgSQL', 'jQuery'],
      one: 'End-to-end ticketing for the CGHS healthcare portal: raise → triage → fix → UAT → test → production → close.',
      spec: [['Role', 'Built end to end: desks, workflows, procedures'], ['Users', '10,000+ across Wellness Centres, IT Cell and C-DAC'], ['Stack', 'Java · JSP · PostgreSQL · PL/pgSQL · jQuery · DataTables']],
      pts: ['Role-based desks for 5 roles, with reject, reopen and bug-fix loops', 'Target UAT and production dates; overdue tickets flagged on every desk', 'Server-side pagination that filters and pages on indexed columns first', 'Ticket ageing, search across 6 desks, export, full history and a knowledge base', 'Fixed a critical ticket-ID overflow with an atomic counter-table upsert'],
      views: [['Workflow', './img/cghs-flow.webp']], links: [], private: 'Internal government system · no public link'
    },
    {
      id: 'analytics', short: 'Analytics', title: 'Enterprise Analytics Platform', k: 'Backend · Live',
      type: 'Backend · Spring Boot', status: 'live', live: true,
      url: 'enterprise-analytics.onrender.com', img: './img/analytics-shot.webp',
      metrics: [['3', 'roles with JWT'], ['4', 'dashboards'], ['1', '"Show SQL" per chart']],
      tags: ['Spring Boot', 'Spring Security', 'JWT', 'PostgreSQL', 'Flyway'],
      one: 'A sales, customer and support analytics dashboard with secure, role-based APIs and real analytical SQL.',
      spec: [['Role', 'Solo: design, backend, SQL, UI, deployment'], ['Stack', 'Spring Boot · Spring Security · JWT · PostgreSQL · Flyway · JDBC/JPA'], ['Hosting', 'Render, with a health-check endpoint']],
      pts: ['JWT login with Admin, Manager and Analyst roles', 'Analytical SQL in versioned files: moving averages, trailing-12-month revenue, backlog trends', 'Cached analytics with an admin cache-clear, and Flyway migrations', 'A "Show SQL" view behind every chart'],
      views: [['Screenshot', './img/analytics-shot.webp'], ['Architecture', './img/analytics-arch.webp']],
      links: [['Live demo', 'https://enterprise-analytics.onrender.com/'], ['Code', 'https://github.com/dev270303/enterprise-analytics-platform']]
    },
    {
      id: 'duo', short: 'Sweet Duo', title: 'Sweet Duo', k: 'Realtime · Live',
      type: 'Realtime · WebRTC', status: 'live', live: true,
      url: 'dev270303.github.io/sweet-duo', img: './img/duo-shot.webp',
      metrics: [['6', 'games'], ['0', 'servers'], ['0', 'sign-ups']],
      tags: ['JavaScript', 'WebRTC', 'PeerJS', 'HTML', 'CSS'],
      one: 'A browser game room: six classics played live with friends, each on their own phone. No app, no sign-up, no backend.',
      spec: [['Games', 'Tic-Tac-Toe · Bingo · Dots & Boxes · Ludo · Snakes & Ladders · Uno'], ['Stack', 'JavaScript · WebRTC · PeerJS · HTML · CSS'], ['Hosting', 'GitHub Pages']],
      pts: ['Peer-to-peer rooms over WebRTC: one player hosts, friends join', 'A shared game kit for turns, rooms, sound and storage across all 6 games', 'Chat, reactions and player profiles; reconnecting peers'],
      views: [['Screenshot', './img/duo-shot.webp'], ['Architecture', './img/duo-arch.webp']],
      links: [['Play', 'https://dev270303.github.io/sweet-duo/'], ['Code', 'https://github.com/dev270303/sweet-duo']]
    },
    {
      id: 'trip', short: 'Trip Assistant', title: 'AI Trip Assistant', k: 'Applied AI · Capstone',
      type: 'Applied AI · capstone', status: 'live', live: true,
      url: 'mmt-assistant.ai.studio', img: './img/trip-shot.webp',
      metrics: [['4', 'ideas RICE-scored'], ['8', 'eval test cases'], ['1', 'live AI app']],
      tags: ['LLM APIs', 'Prompt engineering', 'PRD', 'Evals', 'GTM'],
      one: 'A product case study and live AI prototype that tackles recommendation bias: hotel search kept surfacing the same expensive chains, whatever the budget.',
      spec: [['Program', 'Product Management with Applied AI, iHUB DivyaSampark, IIT Roorkee'], ['Tools', 'Google AI Studio · Groq LLM API · Make.com · Airtable'], ['Method', 'Personas · RICE · PRD · evals · responsible AI · GTM']],
      pts: ['Budget-fit re-ranking toggle, chosen from 4 RICE-scored ideas', 'Live app with sign-in, saved trips and family-paced itineraries', 'LLM explanations with human review, which caught a wrong budget figure', 'Evals on 8 test cases × 5 rubric criteria × 5 assertions'],
      views: [['Screenshot', './img/trip-shot.webp']],
      links: [['Live app', 'https://mmt-assistant.ai.studio/'], ['Case study', 'https://docs.google.com/document/d/1jA9KQ7TkdPhs0LYkck_fygWniCLwgJQUE6cWt0tHV_s/edit?usp=sharing'], ['Certificate', CERT]]
    }
  ];

  const REF = { cdac: 'C-DAC', tracker: 'Issue Tracker', analytics: 'Analytics', duo: 'Sweet Duo', trip: 'Trip Assistant' };
  const SKILLS = [
    ['Analytical SQL', 'data', ['analytics']], ['AI evals', 'product', ['trip']], ['Bootstrap 5', 'frontend', ['cdac']],
    ['DataTables', 'frontend', ['tracker']], ['Flyway', 'data', ['analytics']], ['Git & GitLab', 'tools', ['cdac']],
    ['GitHub', 'tools', ['duo', 'analytics']], ['Java', 'backend', ['cdac', 'tracker', 'analytics']], ['JavaScript', 'frontend', ['duo', 'cdac']],
    ['JDBC', 'backend', ['cdac', 'analytics']], ['jQuery', 'frontend', ['cdac', 'tracker']], ['JWT', 'backend', ['analytics']],
    ['LLM APIs', 'product', ['trip']], ['PL/pgSQL', 'data', ['tracker', 'cdac']], ['PostgreSQL', 'data', ['cdac', 'tracker', 'analytics']],
    ['Postman', 'tools', ['cdac']], ['PRDs', 'product', ['trip']], ['Prompt engineering', 'product', ['trip']],
    ['Query optimisation', 'data', ['tracker']], ['Render', 'tools', ['analytics']], ['REST APIs', 'backend', ['analytics']],
    ['RICE', 'product', ['trip']], ['Servlets & JSP', 'backend', ['cdac', 'tracker']], ['Spring Boot', 'backend', ['analytics']],
    ['Spring Security', 'backend', ['analytics']], ['Struts', 'backend', ['cdac']], ['User research', 'product', ['trip']],
    ['WebRTC & PeerJS', 'frontend', ['duo']]
  ];
  const CATS = [['all', 'all'], ['backend', 'backend'], ['data', 'data'], ['frontend', 'frontend'], ['tools', 'tools'], ['product', 'product & ai']];

  /* ---------------- small utilities ---------------- */
  const toastEl = $('#toast');
  let toastT;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('on'), 2600);
  }
  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(EMAIL);
      toast('COMMIT; — email copied to clipboard');
    } catch {
      location.href = 'mailto:' + EMAIL;
    }
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-copy]')) copyEmail(); });

  // IST clock
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
  const tick = () => { const t = fmt.format(new Date()) + ' IST'; $('#clock').textContent = t; $('#st-clock').textContent = t; };
  tick(); setInterval(tick, 15000);

  // top bar + "LIMIT … OFFSET …" status line
  const bar = $('#bar'), stPage = $('#st-page'), stSec = $('#st-sec');
  let scrollQueued = false;
  const onScroll = () => {
    scrollQueued = false;
    bar.classList.toggle('scrolled', scrollY > 8);
    stPage.textContent = `LIMIT ${innerHeight} OFFSET ${Math.round(scrollY)}`;
  };
  addEventListener('scroll', () => { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  // current section → nav highlight + status line
  const navLinks = $$('[data-nav]');
  const secObs = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const [n, name] = en.target.dataset.sec.split(' ');
      stSec.textContent = `§${n} ${name}`;
      navLinks.forEach((a) => a.classList.toggle('on', a.dataset.nav === en.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('[data-sec]').forEach((s) => secObs.observe(s));
  new IntersectionObserver(([en]) => {
    if (en.isIntersecting) { stSec.textContent = '§00 query'; navLinks.forEach((a) => a.classList.remove('on')); }
  }, { rootMargin: '-45% 0px -50% 0px' }).observe($('#top'));

  /* ---------------- render: work rows ---------------- */
  const list = $('#work-list');
  PROJECTS.forEach((p, i) => {
    const item = document.createElement('div');
    item.setAttribute('role', 'listitem');
    item.innerHTML = `<button class="row" data-open="${i}" aria-label="${esc(p.title)}: open the full record">
      <span class="row-n mono">0${i + 1}</span>
      <span class="row-t">${esc(p.short)}</span>
      <span class="row-k mono">${esc(p.type)}</span>
      <span class="row-s mono"><i class="dot${p.live ? '' : ' dot-off'}"></i>${esc(p.status)}</span>
      <img class="row-img" src="${esc(p.img)}" alt="" loading="lazy" />
    </button>`;
    list.appendChild(item);
  });
  list.addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (b) openRec(+b.dataset.open); });

  /* ---------------- render: skills index ---------------- */
  const ixF = $('#ix-filter'), ix = $('#ix');
  ixF.innerHTML = CATS.map(([c, label]) => {
    const n = c === 'all' ? SKILLS.length : SKILLS.filter((s) => s[1] === c).length;
    return `<button data-cat="${c}" aria-pressed="false">${label}<sup>${n}</sup></button>`;
  }).join('');
  const groups = {};
  SKILLS.slice().sort((a, b) => a[0].localeCompare(b[0])).forEach((s) => { (groups[s[0][0].toUpperCase()] ||= []).push(s); });
  ix.innerHTML = Object.entries(groups).map(([L, rows]) => `<div class="ix-letter"><span>${L}</span>${rows.map(([t, c, refs]) =>
    `<div class="ix-row" data-cat="${c}"><span class="ix-term">${esc(t)}</span><span class="ix-dots"></span><span class="ix-refs">${refs.map((r) => `<button data-ref="${r}">${REF[r]}</button>`).join('')}</span></div>`).join('')}</div>`).join('');
  function filter(cat) {
    $$('button', ixF).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
    $$('.ix-row', ix).forEach((r) => {
      const match = cat === 'all' || r.dataset.cat === cat;
      r.classList.toggle('dim', !match);
      r.classList.toggle('hit', match && cat !== 'all');
    });
  }
  ixF.addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) filter(b.dataset.cat); });
  ix.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ref]'); if (!b) return;
    if (b.dataset.ref === 'cdac') return $('#journey').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    openRec(PROJECTS.findIndex((p) => p.id === b.dataset.ref));
  });
  filter('all');

  /* ---------------- record view (LIMIT 1 OFFSET n) ---------------- */
  const rec = $('#rec'), panel = $('#rec-panel'), recBody = $('#rec-body'), recPos = $('#rec-pos');
  let cur = 0, lastFocus = null, closing = false;

  function recHTML(p) {
    // project links sit in the media bar, right after the view tabs
    const links = p.links.length
      ? p.links.map(([l, u], i) => `<a class="rec-go${i ? '' : ' rec-go-main'}" href="${esc(u)}" target="_blank" rel="noopener">${esc(l)} <span aria-hidden="true">↗</span></a>`).join('')
      : `<span class="rec-private">${esc(p.private)}</span>`;
    return `
      <p class="mono rec-k">${esc(p.k)}</p>
      <h3 class="rec-t" id="rec-title">${esc(p.title)}</h3>
      <p class="rec-one">${esc(p.one)}</p>
      <div class="rec-media">
        <div class="rec-tabs mono">
          <div class="rec-views" role="tablist">${p.views.map(([v], i) => `<button role="tab" aria-selected="${i === 0}" data-v="${i}">${esc(v)}</button>`).join('')}</div>
          <div class="rec-acts">${links}</div>
        </div>
        <div class="rec-view"><img src="${esc(p.views[0][1])}" alt="${esc(p.title + ' — ' + p.views[0][0])}" /></div>
      </div>
      <div class="rec-metrics">${p.metrics.map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>
      <dl class="rec-spec">${p.spec.map(([k, v]) => `<div><dt>${esc(k.toLowerCase())}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <ol class="rec-pts">${p.pts.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
      <div class="rec-tags mono">${p.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>`;
  }
  function paint(i) {
    cur = (i + PROJECTS.length) % PROJECTS.length;
    const p = PROJECTS[cur];
    recPos.textContent = `LIMIT 1 OFFSET ${cur} · record ${cur + 1} of ${PROJECTS.length}`;
    recBody.innerHTML = recHTML(p);
    panel.scrollTop = 0;
    const tabs = $$('[data-v]', recBody), view = $('.rec-view img', recBody);
    tabs.forEach((t) => t.addEventListener('click', () => {
      const v = p.views[+t.dataset.v];
      view.src = v[1]; view.alt = p.title + ' — ' + v[0];
      tabs.forEach((x) => x.setAttribute('aria-selected', String(x === t)));
    }));
  }
  function page(dir) {
    if (!motion) return paint(cur + dir);
    gsap.to(recBody, {
      y: -28 * dir, autoAlpha: 0, duration: .2, ease: 'power2.in', overwrite: true,
      onComplete() {
        paint(cur + dir);
        gsap.fromTo(recBody, { y: 36 * dir, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .55, ease: 'expo.out' });
        recIn();
      }
    });
  }
  function recIn() {
    if (!motion) return;
    gsap.from($$('.rec-t, .rec-one, .rec-media, .rec-metrics > div, .rec-spec > div, .rec-pts li', recBody), {
      y: 18, autoAlpha: 0, duration: .6, ease: 'expo.out', stagger: .035, delay: .08, clearProps: 'all'
    });
  }
  function openRec(i) {
    if (i < 0) return;
    lastFocus = document.activeElement;
    paint(i);
    rec.showModal();
    document.body.classList.add('lock');
    if (motion) {
      gsap.fromTo(panel, { xPercent: 100 }, { xPercent: 0, duration: .75, ease: 'expo.out' });
      recIn();
    }
  }
  function closeRec() {
    if (closing || !rec.open) return;
    const done = () => { rec.close(); closing = false; document.body.classList.remove('lock'); window.gsap?.set(panel, { clearProps: 'transform' }); lastFocus?.focus(); };
    if (!motion) return done();
    closing = true;
    gsap.to(panel, { xPercent: 100, duration: .45, ease: 'power3.in', onComplete: done });
  }
  rec.addEventListener('cancel', (e) => { e.preventDefault(); closeRec(); });
  rec.addEventListener('click', (e) => { if (e.target === rec) closeRec(); });
  rec.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') page(1);
    if (e.key === 'ArrowLeft') page(-1);
  });
  $('#rec-x').addEventListener('click', closeRec);
  $('#rec-next').addEventListener('click', () => page(1));
  $('#rec-prev').addEventListener('click', () => page(-1));

  /* ---------------- journey: lanes + activity log (always built) ---------------- */
  const cards = $$('.jr-card');
  const track = $('#jr-track');
  const lanesEl = document.createElement('div');
  lanesEl.className = 'jr-lanes';
  lanesEl.style.setProperty('--n', cards.length);
  lanesEl.innerHTML = cards.map((c) => `<span class="jr-lane"><b>${esc(c.dataset.status)}</b><i>${esc(c.dataset.when)}</i></span>`).join('');
  track.prepend(lanesEl);
  const lanes = $$('.jr-lane', lanesEl);
  $('#jr-log').innerHTML = cards.map((c, i) =>
    `<li><span>${esc(c.dataset.when)}</span><span>${i ? '→ ' : ''}${esc(c.dataset.status.toLowerCase())}</span></li>`).join('');
  const logs = $$('#jr-log li');

  /* ---------------- split helpers ---------------- */
  // hero name → letters
  $$('.nm-word').forEach((w) => {
    w.innerHTML = [...w.textContent].map((ch) => `<span class="ch" aria-hidden="true">${ch}</span>`).join('');
  });
  // about statement → words
  const read = $('#read');
  read.innerHTML = read.textContent.trim().split(/\s+/).map((w) => `<span class="w">${esc(w)}</span>`).join(' ');
  const words = $$('.w', read);
  // headline lines → text wrapper + selection block
  $$('.sel-line').forEach((l) => {
    l.innerHTML = `<span class="sel-txt">${l.innerHTML}</span><span class="sel-block" aria-hidden="true"></span>`;
  });

  /* ---------------- fit the name to the measure ---------------- */
  const nm = $('#nm');
  const lineWords = $$('.nm-word');
  const BASE_W = 100;
  function fitName() {
    // measure a fresh off-screen copy at 100px: the live letters can report stale widths
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;white-space:nowrap;font-size:100px;font-weight:800;letter-spacing:-.012em;font-variation-settings:"wdth" 100;text-transform:uppercase;font-family:' + getComputedStyle(nm).fontFamily;
    document.body.appendChild(probe);
    const widest = Math.max(...lineWords.map((w) => { probe.textContent = w.textContent; return probe.getBoundingClientRect().width; }));
    probe.remove();
    const avail = nm.clientWidth;
    const size = (100 * avail / widest * 0.985).toFixed(2) + 'px';
    nm.style.fontSize = size;
    nm.parentElement.style.setProperty('--nm', size);
  }
  fitName();
  document.fonts?.ready.then(() => { fitName(); hasGSAP && ScrollTrigger.refresh(); });
  let fitT;
  addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => { fitName(); accordion.reset(); }, 120); });

  /* ---------------- the name is a fixed-length buffer ----------------
     Letters near the pointer widen, the rest give the room back, so the
     line keeps its length. Width axis + weight, eased every frame. */
  const accordion = (() => {
    const lines = lineWords.map((w) => ({ chars: $$('.ch', w), w: [], g: [], c: [] }));
    lines.forEach((L) => { L.w = L.chars.map(() => BASE_W); L.g = L.chars.map(() => 0); });
    let px = 0, py = 0, inside = false, raf = 0, enabled = false, sigma = 100;
    const write = (c, w, g) => { c.style.fontVariationSettings = `"wdth" ${w.toFixed(2)}, "wght" ${(800 + 100 * g).toFixed(0)}`; };
    // letter centres in page coordinates, taken once at rest: no layout reads per frame
    function measure() {
      sigma = parseFloat(nm.style.fontSize || getComputedStyle(nm).fontSize) * 0.75;
      lines.forEach((L) => {
        L.c = L.chars.map((c) => { const r = c.getBoundingClientRect(); return { x: r.left + scrollX + r.width / 2, y: r.top + scrollY + r.height / 2 }; });
      });
    }
    function frame() {
      raf = 0;
      let busy = false;
      lines.forEach((L) => {
        const target = L.c.map((p) => {
          if (!inside) return 0;
          const dx = (px - p.x) / sigma, dy = (py - p.y) / (sigma * 1.4);
          return Math.exp(-(dx * dx + dy * dy));
        });
        const mean = target.reduce((a, b) => a + b, 0) / (target.length || 1);
        L.chars.forEach((c, i) => {
          const tw = clamp(BASE_W + 58 * ((target[i] || 0) - mean), 62, 125);
          const dw = tw - L.w[i], dg = (target[i] || 0) - L.g[i];
          if (Math.abs(dw) < 0.04 && Math.abs(dg) < 0.002) return;
          busy = true;
          L.w[i] += dw * 0.14;
          L.g[i] += dg * 0.14;
          write(c, L.w[i], L.g[i]);
        });
      });
      if (busy) raf = requestAnimationFrame(frame);
    }
    const kick = () => { if (enabled && !raf) raf = requestAnimationFrame(frame); };
    const hero = $('#top');
    hero.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; px = e.pageX; py = e.pageY; inside = true; kick(); });
    hero.addEventListener('pointerleave', () => { inside = false; kick(); });
    return {
      enable() { enabled = fine && motion; if (enabled) requestAnimationFrame(measure); },
      reset() {
        lines.forEach((L) => { L.w.fill(BASE_W); L.g.fill(0); L.chars.forEach((c) => (c.style.fontVariationSettings = '')); });
        if (enabled) requestAnimationFrame(measure);
      }
    };
  })();

  if (!hasGSAP) return;

  /* ================= MOTION ================= */

  /* ---- hero: the query runs, the name is the result ---- */
  function heroIntro() {
    const q = $('#q-text'), full = q.dataset.text;
    const chars = $$('.ch', nm);
    const hl = $('.hl');
    if (!motion) { hl.classList.add('on'); accordion.enable(); return; }

    gsap.set(['.hero-q', '#nm', '.hero-aside', '.rs'], { visibility: 'visible' });
    q.textContent = '';
    const wide = chars.map(() => ({ w: 125 }));
    const applyW = () => chars.forEach((c, i) => { c.style.fontVariationSettings = `"wdth" ${wide[i].w.toFixed(2)}, "wght" 800`; });
    applyW();
    gsap.set(chars, { yPercent: 108 });
    gsap.set('.hero-aside > *', { y: 24, autoAlpha: 0 });
    gsap.set('.rs-row', { clipPath: 'inset(0 100% 0 0)' });
    gsap.set('.rs-foot', { autoAlpha: 0 });

    const typed = { n: 0 };
    const ms = { v: 0 };
    const tl = gsap.timeline({ delay: .25, onComplete: () => { accordion.enable(); chars.forEach((c) => (c.style.fontVariationSettings = '')); } });
    tl.to(typed, { n: full.length, duration: full.length * 0.017, ease: 'none', onUpdate: () => { q.textContent = full.slice(0, Math.round(typed.n)); } })
      .to(chars, { yPercent: 0, duration: 1.15, ease: 'expo.out', stagger: .05 }, '+=.12')
      .to(wide, { w: BASE_W, duration: 1.5, ease: 'expo.out', stagger: .05, onUpdate: applyW }, '<')
      .to('.rs-row', { clipPath: 'inset(0 0% 0 0)', duration: .9, ease: 'expo.inOut', stagger: .1 }, '-=1.1')
      .to(ms, { v: 0.42, duration: .6, ease: 'power2.out', onUpdate: () => { $('#q-ms').textContent = ms.v.toFixed(2); } }, '-=.4')
      .to('.rs-foot', { autoAlpha: 1, duration: .4 }, '<')
      .to('.hero-aside > *', { y: 0, autoAlpha: 1, duration: .9, ease: 'expo.out', stagger: .1 }, '-=1.2')
      .add(() => hl.classList.add('on'), '-=.5');
    if (scrollY > innerHeight * .5) tl.progress(1);
  }
  heroIntro();

  const mm = gsap.matchMedia();

  /* ---- everything that only runs with motion allowed ---- */
  mm.add('(min-width: 0px)', () => {
    if (!motion) return;

    // section headers: rule draws, labels set
    $$('.sh').forEach((sh) => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: sh, start: 'top 90%', once: true } });
      tl.from($('.sh-rule', sh), { scaleX: 0, duration: 1.3, ease: 'expo.out' })
        .from([...sh.children].filter((c) => !c.classList.contains('sh-rule')), { y: 10, autoAlpha: 0, duration: .6, ease: 'power3.out', stagger: .06 }, 0);
    });

    // headlines: a selection block sweeps across, leaves the words behind
    $$('.flex').forEach((h) => {
      const lines = $$('.sel-line', h);
      const tl = gsap.timeline({ scrollTrigger: { trigger: h, start: 'top 85%', once: true } });
      lines.forEach((l, i) => {
        const block = $('.sel-block', l), txt = $('.sel-txt', l);
        gsap.set(txt, { autoAlpha: 0 });
        tl.fromTo(block, { scaleX: 0, transformOrigin: 'left' }, { scaleX: 1, duration: .5, ease: 'expo.inOut' }, i * .14)
          .set(txt, { autoAlpha: 1 }, i * .14 + .5)
          .to(block, { scaleX: 0, transformOrigin: 'right', duration: .55, ease: 'expo.inOut' }, i * .14 + .5);
      });
    });

    // headings compress under fast scrolling, relax when it stops
    const flexEls = $$('.flex');
    const bases = flexEls.map((el) => parseFloat(getComputedStyle(el).getPropertyValue('--w')) || 86);
    const setters = flexEls.map((el) => gsap.quickTo(el, '--w', { duration: .55, ease: 'power3.out' }));
    let relax;
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate(self) {
        const squeeze = Math.min(Math.abs(self.getVelocity()) / 110, 24);
        setters.forEach((s, i) => s(bases[i] - squeeze));
        relax?.kill();
        relax = gsap.delayedCall(.14, () => setters.forEach((s, i) => s(bases[i])));
      }
    });

    // about: the paragraph gets selected as you read it
    read.classList.add('armed');
    let lastN = -1;
    ScrollTrigger.create({
      trigger: read, start: 'top 78%', end: 'bottom 40%',
      onUpdate(self) {
        const n = Math.floor(self.progress * (words.length + 3));
        if (n === lastN) return; lastN = n;
        words.forEach((w, i) => {
          const done = self.progress >= 0.999;
          w.classList.toggle('on', done || i < n - 3);
          w.classList.toggle('sel', !done && i >= n - 3 && i < n);
        });
      }
    });

    // stats: odometer columns
    const odos = $$('.odo');
    odos.forEach((o) => {
      const v = o.dataset.v;
      o.setAttribute('aria-label', v);
      o.innerHTML = [...v].map((ch) => /\d/.test(ch)
        ? `<span class="odo-c" aria-hidden="true"><span class="odo-s" data-d="${ch}">${'01234567890123456789'.split('').map((d) => `<span>${d}</span>`).join('')}</span></span>`
        : `<span aria-hidden="true">${ch}</span>`).join('');
    });
    ScrollTrigger.create({
      trigger: '.stats', start: 'top 85%', once: true,
      onEnter() {
        odos.forEach((o, k) => {
          const strips = $$('.odo-s', o);
          strips.forEach((s, j) => {
            gsap.fromTo(s, { yPercent: 0 }, { yPercent: -(10 + +s.dataset.d) * 5, duration: 1.8, ease: 'expo.out', delay: k * .12 + (strips.length - 1 - j) * .09 });
          });
        });
        gsap.from('.stat > span', { y: 12, autoAlpha: 0, duration: .8, ease: 'expo.out', stagger: .08, delay: .3 });
      }
    });

    // work rows rise in as a result set
    gsap.from('.row', { yPercent: 30, autoAlpha: 0, duration: .9, ease: 'expo.out', stagger: .08, scrollTrigger: { trigger: '#work-list', start: 'top 85%', once: true } });

    // index letters, education rows, contact rows
    ScrollTrigger.batch('.ix-letter, .edu-row, .ct-row', {
      start: 'top 92%', once: true,
      onEnter: (els) => gsap.from(els, { y: 26, autoAlpha: 0, duration: .8, ease: 'expo.out', stagger: .06 })
    });

    // contact: the transaction line types itself
    const cq = $('.commit-q'), cqText = cq.textContent;
    cq.textContent = '';
    const cqo = { n: 0 };
    gsap.to(cqo, { n: cqText.length, duration: cqText.length * .02, ease: 'none', onUpdate: () => (cq.textContent = cqText.slice(0, Math.round(cqo.n))), scrollTrigger: { trigger: cq, start: 'top 85%', once: true } });

    return () => {
      read.classList.remove('armed');
      words.forEach((w) => w.classList.remove('on', 'sel'));
      odos.forEach((o) => (o.textContent = o.dataset.v));
      cq.textContent = cqText;
    };
  });

  /* ---- journey: a pinned ticket that moves through its statuses ---- */
  mm.add('(min-width: 960px) and (min-height: 620px)', () => {
    if (!motion) return;
    root.classList.add('jr-pin');
    const N = cards.length, token = $('#jr-token'), fill = $('#jr-fill');
    let idx = -1;

    function show(i, dir, instant) {
      const prev = idx >= 0 ? cards[idx] : null, next = cards[i];
      idx = i;
      cards.forEach((c) => { if (c !== prev && c !== next) { gsap.killTweensOf(c); gsap.set(c, { autoAlpha: 0 }); } });
      lanes.forEach((l, k) => { l.classList.toggle('done', k < i); l.classList.toggle('cur', k === i); });
      logs.forEach((l, k) => { l.classList.toggle('on', k <= i); l.classList.toggle('cur', k === i); });
      if (instant) { gsap.set(next, { autoAlpha: 1, y: 0 }); return; }
      if (prev) gsap.to(prev, { autoAlpha: 0, y: -46 * dir, duration: .32, ease: 'power2.in', overwrite: true });
      gsap.fromTo(next, { autoAlpha: 0, y: 56 * dir }, { autoAlpha: 1, y: 0, duration: .8, ease: 'expo.out', delay: prev ? .14 : 0, overwrite: true });
      gsap.fromTo($('h3', next), { '--w': 125 }, { '--w': 78, duration: 1.1, ease: 'expo.out', delay: prev ? .14 : 0 });
      gsap.fromTo($('.stamp', next), { scale: 2.1, rotation: -18, autoAlpha: 0 }, { scale: 1, rotation: -6, autoAlpha: 1, duration: .46, ease: 'back.out(2.4)', delay: .42 });
      gsap.fromTo(next, { x: 0 }, { keyframes: { x: [0, -4, 3, -1, 0] }, duration: .24, delay: .78, ease: 'none' });
    }
    function moveToken(pos) {
      const laneW = track.clientWidth / N;
      token.style.transform = `translateX(${(pos * laneW).toFixed(1)}px)`;
      fill.style.transform = `scaleX(${(pos / N).toFixed(4)})`;
    }
    $$('h3', $('#jr-cards')).forEach((h) => h.style.fontVariationSettings = '"wdth" var(--w, 78)');
    gsap.set(cards, { autoAlpha: 0 });
    show(0, 1, true);
    moveToken(0);

    const st = ScrollTrigger.create({
      trigger: '#jr-stage', start: 'top top', end: () => '+=' + Math.round(innerHeight * (N - 1) * 0.7),
      pin: true, anticipatePin: 1,
      snap: { snapTo: 1 / (N - 1), duration: { min: .2, max: .55 }, delay: .08, ease: 'power2.inOut' },
      onUpdate(self) {
        const pos = self.progress * (N - 1);
        moveToken(pos);
        const i = Math.round(pos);
        if (i !== idx) show(i, self.direction || 1);
      },
      onRefresh(self) { moveToken(self.progress * (N - 1)); }
    });

    return () => {
      st.kill();
      root.classList.remove('jr-pin');
      gsap.set(cards, { clearProps: 'all' });
      $$('.stamp', $('#jr-cards')).forEach((s) => gsap.set(s, { clearProps: 'all' }));
      $$('h3', $('#jr-cards')).forEach((h) => h.style.fontVariationSettings = '');
      idx = -1;
    };
  });

  /* ---- journey on small screens: tickets stamp as they arrive ---- */
  mm.add('(max-width: 959px), (max-height: 619px)', () => {
    if (!motion) return;
    const sts = cards.map((c) => ScrollTrigger.create({
      trigger: c, start: 'top 82%', once: true,
      onEnter() {
        gsap.from(c, { y: 40, autoAlpha: 0, duration: .9, ease: 'expo.out' });
        gsap.fromTo($('.stamp', c), { scale: 2, rotation: -18, autoAlpha: 0 }, { scale: 1, rotation: -6, autoAlpha: 1, duration: .45, ease: 'back.out(2.4)', delay: .35 });
      }
    }));
    return () => sts.forEach((s) => s.kill());
  });

  /* ---- work: one preview window glides between rows ---- */
  if (fine && motion) {
    const work = $('#work'), peek = $('#peek'), peekIn = $('#peek-in');
    peekIn.innerHTML = PROJECTS.map((p) => `<img src="${esc(p.img)}" alt="" />`).join('');
    const imgs = $$('img', peekIn);
    const yTo = gsap.quickTo(peek, 'y', { duration: .7, ease: 'power3.out' });
    const rTo = gsap.quickTo(peek, 'rotation', { duration: .9, ease: 'power3.out' });
    let shown = -1, z = 1, lastY = null;
    const rows = $$('.row', list);
    rows.forEach((row, i) => {
      row.addEventListener('pointerenter', () => {
        const wTop = work.getBoundingClientRect().top;
        const floor = $('.tbl-head', list).getBoundingClientRect().top - wTop; // never rise above the table
        const y = Math.max(floor, row.getBoundingClientRect().top - wTop + row.offsetHeight / 2 - peek.offsetHeight / 2);
        if (lastY === null) { gsap.set(peek, { y }); }
        else { rTo(clamp((y - lastY) / 40, -4, 4)); gsap.delayedCall(.25, () => rTo(0)); yTo(y); }
        lastY = y;
        gsap.to(peek, { autoAlpha: 1, scale: 1, duration: .45, ease: 'expo.out', overwrite: 'auto' });
        if (shown !== i) {
          const img = imgs[i];
          img.style.zIndex = ++z;
          gsap.fromTo(img, { clipPath: 'inset(100% 0% 0% 0%)', scale: 1.12 }, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: .75, ease: 'expo.out', overwrite: true });
          shown = i;
        }
      });
    });
    list.addEventListener('pointerleave', () => {
      gsap.to(peek, { autoAlpha: 0, scale: .94, duration: .35, ease: 'power2.in', overwrite: 'auto' });
      lastY = null;
    });
  }

  addEventListener('load', () => ScrollTrigger.refresh());
})();
