(() => {
  'use strict';
  const $ = id => document.getElementById(id);

  const DB = {
    customers: { cols: ['id', 'name', 'city', 'joined'], rows: [
      [1, 'Aarav', 'Delhi', 2021], [2, 'Diya', 'Mumbai', 2022], [3, 'Kabir', 'Delhi', 2023], [4, 'Meera', 'Pune', 2021],
      [5, 'Rohan', 'Noida', 2024], [6, 'Sara', 'Mumbai', 2022], [7, 'Vihaan', 'Jaipur', 2025], [8, 'Anaya', 'Delhi', 2024]] },
    orders: { cols: ['id', 'customer_id', 'item', 'amount', 'status'], rows: [
      [101, 1, 'Masala chai', 120, 'paid'], [102, 2, 'Laptop sleeve', 899, 'paid'], [103, 1, 'Headphones', 1499, 'paid'],
      [104, 3, 'Notebook', 60, 'refunded'], [105, 4, 'Desk lamp', 749, 'paid'], [106, 2, 'Phone case', 299, 'pending'],
      [107, 6, 'Backpack', 1299, 'paid'], [108, 3, 'Coffee beans', 450, 'paid'], [109, 6, 'Water bottle', 349, 'refunded'],
      [110, 1, 'Keyboard', 2199, 'pending'], [111, 4, 'Plant pot', 199, 'paid'], [112, 8, 'Sneakers', 2499, 'paid']] }
  };

  const PRESETS = [
    ['Filter & sort', `SELECT name, city
FROM customers
WHERE city = 'Delhi' OR joined >= 2024
ORDER BY name;`],
    ['JOIN', `SELECT c.name, o.item, o.amount
FROM customers c
JOIN orders o ON o.customer_id = c.id
WHERE o.status = 'paid'
ORDER BY o.amount DESC;`],
    ['GROUP BY + HAVING', `SELECT c.city, COUNT(*) AS orders, SUM(o.amount) AS revenue
FROM customers c
JOIN orders o ON o.customer_id = c.id
WHERE o.status <> 'refunded'
GROUP BY c.city
HAVING SUM(o.amount) > 1000
ORDER BY revenue DESC;`],
    ['Who never ordered?', `SELECT c.name, c.city
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.id IS NULL;`],
    ['Top 3', `SELECT item, amount
FROM orders
ORDER BY amount DESC
LIMIT 3;`],
    ['DISTINCT', `SELECT DISTINCT city
FROM customers
ORDER BY city;`],
    ['The alias trap', `SELECT item, amount * 1.18 AS with_gst
FROM orders
WHERE with_gst > 1000;`]
  ];

  /* ---------- editor highlighting ---------- */
  const KW = /\b(SELECT|DISTINCT|FROM|JOIN|INNER|LEFT|OUTER|ON|WHERE|GROUP|BY|HAVING|ORDER|ASC|DESC|LIMIT|AND|OR|NOT|AS|IN|IS|NULL|LIKE|BETWEEN|CASE|WHEN|THEN|ELSE|END|TRUE|FALSE)\b/gi;
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  function paint(s) {
    let out = '', i = 0;
    const re = /(--[^\n]*)|('(?:[^']|'')*'?)|(\b\d+(?:\.\d+)?\b)|(\b(?:COUNT|SUM|AVG|MIN|MAX|UPPER|LOWER|LENGTH|ROUND|ABS|COALESCE)(?=\s*\())|([A-Za-z_]+)/gi;
    let m;
    while ((m = re.exec(s))) {
      out += esc(s.slice(i, m.index)); i = re.lastIndex;
      if (m[1]) out += `<span class="c">${esc(m[1])}</span>`;
      else if (m[2]) out += `<span class="s">${esc(m[2])}</span>`;
      else if (m[3]) out += `<span class="n">${m[3]}</span>`;
      else if (m[4]) out += `<span class="f">${m[4]}</span>`;
      else out += KW.test(m[5]) ? `<span class="k">${m[5]}</span>` : esc(m[5]);
      KW.lastIndex = 0;
    }
    return out + esc(s.slice(i));
  }
  let markRange = null;
  function renderEditor() {
    const s = $('sql').value;
    if (markRange && markRange[1] <= s.length) {
      const [a, b] = markRange;
      const body = s.slice(a, b).replace(/\s+$/, ''), tail = s.slice(a + body.length, b);
      $('hl').innerHTML = paint(s.slice(0, a)) + '<mark>' + paint(body) + '</mark>' + paint(tail) + paint(s.slice(b)) + '\n';
    } else $('hl').innerHTML = paint(s) + '\n';
    $('hl').scrollTop = $('sql').scrollTop;
  }
  $('sql').addEventListener('input', () => { markRange = null; renderEditor(); markPreset(); });
  $('sql').addEventListener('scroll', () => { $('hl').scrollTop = $('sql').scrollTop; });
  $('sql').addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); }
    if (e.key === 'Tab') { e.preventDefault(); document.execCommand ? document.execCommand('insertText', false, '  ') : null; }
  });

  /* ---------- presets & tables ---------- */
  $('presets').innerHTML = PRESETS.map((p, i) => `<button class="preset" role="listitem" data-i="${i}" aria-pressed="false">${p[0]}</button>`).join('');
  $('presets').addEventListener('click', e => { const b = e.target.closest('.preset'); if (!b) return; $('sql').value = PRESETS[b.dataset.i][1]; markRange = null; renderEditor(); markPreset(); run(); });
  function markPreset() { const v = $('sql').value.trim(); document.querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', PRESETS[b.dataset.i][1].trim() === v)); }
  $('tables').innerHTML = Object.entries(DB).map(([n, t]) => `<h3>${n}</h3><div class="tables-wrap"><table class="mini"><tr>${t.cols.map(c => `<th>${c}</th>`).join('')}</tr>${t.rows.map(r => `<tr>${r.map(v => `<td>${esc(String(v))}</td>`).join('')}</tr>`).join('')}</table></div>`).join('');

  /* ---------- the show ---------- */
  let show = null, at = -1, playing = false, timer = null, busy = false;
  const speed = () => +$('speed').value;

  function run() {
    stop();
    const src = $('sql').value;
    try {
      show = Theatre.run(src, DB);
      $('err').classList.add('hidden');
    } catch (e) {
      if (!(e instanceof Theatre.SqlError)) { console.error(e); }
      const line = e.pos != null ? src.slice(0, e.pos).split('\n').length : null;
      $('err').innerHTML = `<b>${line ? 'Line ' + line + ': ' : ''}</b>${esc(e.message)}`;
      $('err').classList.remove('hidden');
      show = null; at = -1; $('order').innerHTML = ''; $('grid').innerHTML = ''; $('stCount').textContent = '';
      $('stN').textContent = 'The curtain stays down';
      $('stTitle').textContent = /runs before SELECT/.test(e.message) ? 'Caught by the running order' : 'The database stopped before starting';
      $('stSay').textContent = e.message;
      if (e.pos != null) { markRange = [e.pos, Math.min(src.length, e.pos + Math.max(1, (/^\w+/.exec(src.slice(e.pos)) || [' '])[0].length))]; renderEditor(); }
      return;
    }
    $('order').innerHTML = show.steps.map((s, i) => `<li><button data-i="${i}">${s.clause}</button></li>`).join('');
    $('grid').innerHTML = ''; at = -1;
    go(0, true); play();
  }

  function clauseRange(step) {
    const name = step.clause === 'DISTINCT' ? 'SELECT' : step.clause;
    const cs = show.clauses.filter(c => c.name === name);
    if (!cs.length) return null;
    if (name === 'JOIN') { const k = show.steps.filter(s => s.clause === 'JOIN').indexOf(step); return [cs[k].start, cs[k].end]; }
    return [cs[0].start, cs[0].end];
  }

  async function go(i, first) {
    if (!show || i < 0 || i >= show.steps.length || busy) return;
    busy = true;
    const step = show.steps[i], forward = i > at;
    at = i;
    document.querySelectorAll('#order button').forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('done', k < i); });
    $('stN').textContent = `Step ${i + 1} of ${show.steps.length}${i === show.steps.length - 1 ? ' · the result' : ''}`;
    $('stTitle').textContent = step.title;
    $('stSay').textContent = step.say;
    markRange = clauseRange(step); renderEditor();
    await animateTo(step, !first && forward);
    $('stCount').textContent = `${step.rows.length} row${step.rows.length === 1 ? '' : 's'}`;
    $('prevBtn').disabled = i === 0; $('nextBtn').disabled = i === show.steps.length - 1;
    busy = false;
  }

  const fmtCell = v => v === null || v === undefined ? '<span class="nul">NULL</span>' : typeof v === 'number' ? `<span class="num">${v}</span>` : `<span>${esc(String(v))}</span>`;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));

  async function animateTo(step, animate) {
    const grid = $('grid');
    const old = new Map([...grid.querySelectorAll('.row')].map(el => [el.dataset.key, el]));
    const nextKeys = new Set(step.rows.map(r => r.key)), origins = new Set(step.rows.map(r => r.from).filter(Boolean));
    if (animate) {
      const leaving = [...old].filter(([k]) => !nextKeys.has(k) && !origins.has(k));
      if (leaving.length) { leaving.forEach(([, el]) => el.classList.add('out')); await wait(520 / speed()); }
    }
    const rects = new Map([...old].map(([k, el]) => [k, el.getBoundingClientRect()]));
    const n = step.columns.length;
    grid.style.setProperty('--cols', `repeat(${n}, minmax(${n > 6 ? 84 : 100}px, auto))`);
    grid.innerHTML = `<div class="hrow">${step.columns.map(c => `<span>${esc(c)}</span>`).join('')}</div>` +
      (step.rows.length ? step.rows.map(r => `<div class="row ${r.tone || ''}" data-key="${esc(r.key)}">${r.cells.map(fmtCell).join('')}${r.badge ? `<i class="badge">${r.badge}</i>` : ''}</div>`).join('')
        : '<div class="empty-stage">No rows left. Every row was filtered out.</div>');
    if (!animate || calm) return;
    const els = [...grid.querySelectorAll('.row')];
    els.forEach((el, idx) => {
      const r = step.rows[idx];
      const from = rects.get(r.key) || rects.get(r.from);
      if (from) {
        const to = el.getBoundingClientRect(), dx = from.left - to.left, dy = from.top - to.top;
        if (dx || dy) el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 650 / speed(), easing: 'cubic-bezier(.2,.8,.2,1)', delay: Math.min(idx * 18, 220) / speed() });
        if (!old.has(r.key)) el.animate([{ opacity: .3 }, { opacity: 1 }], { duration: 500 / speed() });
      } else el.animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 450 / speed(), delay: Math.min(idx * 25, 300) / speed(), fill: 'backwards' });
    });
    await wait(450 / speed());
  }

  function play() {
    if (!show) { run(); return; }
    if (at >= show.steps.length - 1) { $('grid').innerHTML = ''; at = -1; go(0, true); }
    playing = true; setPlayIcon(); tick();
  }
  function tick() { clearTimeout(timer); if (!playing) return; timer = setTimeout(async () => { if (!playing) return; if (at >= show.steps.length - 1) { stop(); return; } await go(at + 1); tick(); }, 2600 / speed()); }
  function stop() { playing = false; clearTimeout(timer); setPlayIcon(); }
  function setPlayIcon() {
    $('playIco').innerHTML = playing ? '<path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/>' : '<path d="M8 5v14l11-7z" fill="currentColor"/>';
    $('playBtn').setAttribute('aria-label', playing ? 'Pause' : 'Play');
  }
  $('playBtn').addEventListener('click', () => (playing ? stop() : play()));
  $('nextBtn').addEventListener('click', () => { stop(); go(at + 1); });
  $('prevBtn').addEventListener('click', () => { stop(); go(at - 1); });
  $('order').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; stop(); go(+b.dataset.i); });
  $('runBtn').addEventListener('click', run);
  document.addEventListener('keydown', e => {
    if (e.target === $('sql')) return;
    if (e.key === 'ArrowRight') { stop(); go(at + 1); } else if (e.key === 'ArrowLeft') { stop(); go(at - 1); }
    else if (e.key === ' ' && e.target === document.body) { e.preventDefault(); playing ? stop() : play(); }
  });

  /* ---------- start ---------- */
  const fromHash = decodeURIComponent(location.hash.slice(1));
  $('sql').value = fromHash.startsWith('SELECT') ? fromHash : PRESETS[2][1];
  renderEditor(); markPreset();
  run();
})();
