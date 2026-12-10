/* Drive Sweep: finds what is filling a Google Drive and moves it to the trash.
   Everything runs in this tab. Only file metadata is read; contents are never downloaded. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const DAY = 864e5, NOW = Date.now();
  const SCOPE = 'https://www.googleapis.com/auth/drive';
  const API = 'https://www.googleapis.com/drive/v3';
  const FIELDS = 'nextPageToken,files(id,name,mimeType,size,quotaBytesUsed,md5Checksum,createdTime,modifiedTime,viewedByMeTime,webViewLink)';
  // A client ID can be baked in here for a deployed copy; otherwise each visitor brings their own.
  const BUILT_IN_CLIENT_ID = '';

  const state = { token: null, demo: false, files: [], byId: new Map(), quota: null, user: '', sweeps: [], sel: new Set(), trashed: new Set(), open: null, shown: 200, lastSwept: [] };

  /* ---------- helpers ---------- */
  const fmt = b => {
    if (!b) return '0 MB';
    const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0;
    while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
    return (b >= 100 || i < 2 ? Math.round(b) : b.toFixed(1)) + ' ' + u[i];
  };
  const ago = t => {
    if (!t) return 'never opened';
    const d = (NOW - t) / DAY;
    if (d < 1) return 'today'; if (d < 31) return Math.round(d) + ' days ago';
    if (d < 365) return Math.round(d / 30.4) + ' months ago';
    const y = d / 365; return (y < 1.5 ? 'a year' : Math.round(y) + ' years') + ' ago';
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ext = n => { const m = /\.([a-z0-9]{1,5})$/i.exec(n); return m ? m[1].toLowerCase() : ''; };
  const show = id => ['start', 'scanning', 'results'].forEach(s => $(s).classList.toggle('hidden', s !== id));

  function kind(f) {
    const m = f.mimeType || '', e = ext(f.name);
    if (m.startsWith('video/')) return ['video', 'VID', '#d4693b'];
    if (m.startsWith('image/')) return ['image', (e || 'IMG').slice(0, 4).toUpperCase(), '#3d7fb8'];
    if (m.startsWith('audio/')) return ['audio', 'AUD', '#c98a12'];
    if (m === 'application/pdf') return ['pdf', 'PDF', '#b8402f'];
    if (/^(zip|rar|7z|tar|gz|tgz|iso|dmg|exe|msi|apk|pkg|bin)$/.test(e) || /zip|rar|7z|x-tar|gzip/.test(m)) return ['archive', (e || 'ZIP').slice(0, 4).toUpperCase(), '#8a4f8f'];
    if (m.startsWith('application/vnd.google-apps')) return ['gdoc', m.split('.').pop().slice(0, 4).toUpperCase(), '#24573f'];
    if (/word|document|sheet|excel|presentation|powerpoint|text/.test(m)) return ['doc', (e || 'DOC').slice(0, 4).toUpperCase(), '#2f7a5a'];
    return ['other', (e || 'FILE').slice(0, 4).toUpperCase(), '#6c6457'];
  }
  const TYPE_NAMES = { video: 'Videos', image: 'Photos & images', audio: 'Audio', pdf: 'PDFs', archive: 'Archives & installers', gdoc: 'Google files', doc: 'Documents', other: 'Other' };
  const TYPE_COLORS = { video: '#d4693b', image: '#3d7fb8', audio: '#c98a12', pdf: '#b8402f', archive: '#8a4f8f', gdoc: '#24573f', doc: '#2f7a5a', other: '#a89f8f' };

  function normalise(raw) {
    const size = +(raw.quotaBytesUsed || raw.size || 0);
    return {
      id: raw.id, name: raw.name || 'Untitled', mimeType: raw.mimeType || '', size,
      md5: raw.md5Checksum || '', created: Date.parse(raw.createdTime) || 0, modified: Date.parse(raw.modifiedTime) || 0,
      viewed: raw.viewedByMeTime ? Date.parse(raw.viewedByMeTime) : 0, link: raw.webViewLink || '', kind: null
    };
  }

  /* ---------- the sweeps ---------- */
  const RULES = [
    { id: 'dups', ico: '👯', bg: '#fde7c9', color: '#d4693b', title: 'Duplicates', why: 'Byte-for-byte identical files. We keep the oldest copy of each and suggest the rest.',
      find(files) {
        const g = new Map();
        for (const f of files) if (f.md5 && f.size > 0) (g.get(f.md5 + ':' + f.size) || g.set(f.md5 + ':' + f.size, []).get(f.md5 + ':' + f.size)).push(f);
        const groups = [...g.values()].filter(a => a.length > 1).map(a => a.sort((x, y) => x.created - y.created));
        groups.sort((a, b) => b[0].size * (b.length - 1) - a[0].size * (a.length - 1));
        return { groups, items: groups.flatMap(a => a.slice(1)) };
      } },
    { id: 'giants', ico: '🐘', bg: '#e3ddf0', color: '#8a4f8f', title: 'Giants you never open', why: 'Files over 100 MB you haven\'t opened in a year.',
      find: files => ({ items: files.filter(f => f.size >= 100 * 2 ** 20 && (f.viewed || f.modified) < NOW - 365 * DAY) }) },
    { id: 'videos', ico: '🎬', bg: '#f9dccf', color: '#c4552a', title: 'Old videos', why: 'Videos untouched for 6 months. They are usually the biggest thing in a Drive.',
      find: files => ({ items: files.filter(f => f.kind[0] === 'video' && (f.viewed || f.modified) < NOW - 182 * DAY) }) },
    { id: 'installers', ico: '📦', bg: '#e8ddeb', color: '#6f3f75', title: 'Installers & archives', why: '.exe, .dmg, .apk, .iso, .zip and friends older than 3 months. You can download them again.',
      find: files => ({ items: files.filter(f => /^(exe|msi|dmg|pkg|apk|iso|zip|rar|7z|tar|gz|tgz|bin)$/.test(ext(f.name)) && f.modified < NOW - 91 * DAY) }) },
    { id: 'shots', ico: '📸', bg: '#d9e8f5', color: '#3d7fb8', title: 'Screenshot pile', why: 'Screenshots and screen recordings older than a month.',
      find: files => ({ items: files.filter(f => /screen ?shot|screen[ _-]?record|^scr_|^capture/i.test(f.name) && f.created < NOW - 30 * DAY) }) },
    { id: 'copies', ico: '📑', bg: '#dcefe3', color: '#24573f', title: '“Copy of…” files', why: 'Files whose name starts with “Copy of”, or ends in (1), (2)…',
      find: files => ({ items: files.filter(f => /^copy of /i.test(f.name) || /\s\(\d+\)(\.[a-z0-9]+)?$/i.test(f.name)) }) },
    { id: 'forgotten', ico: '🕸️', bg: '#ece6d8', color: '#6c6457', title: 'Forgotten for 2+ years', why: 'Anything over 5 MB that nobody has opened or changed for two years.',
      find: files => ({ items: files.filter(f => f.size >= 5 * 2 ** 20 && Math.max(f.viewed, f.modified) < NOW - 730 * DAY) }) },
    { id: 'empty', ico: '🫙', bg: '#f3efe4', color: '#a89f8f', title: 'Empty & untitled', why: 'Zero-byte files and “Untitled” documents nobody ever wrote in.',
      find: files => ({ items: files.filter(f => (f.size === 0 && !f.mimeType.startsWith('application/vnd.google-apps') && f.mimeType !== 'application/vnd.google-apps.folder') || (/^untitled (document|spreadsheet|presentation|form|drawing)$/i.test(f.name) && f.modified - f.created < 120000)) }) }
  ];

  function analyse() {
    const live = state.files.filter(f => !state.trashed.has(f.id));
    state.sweeps = RULES.map(r => { const res = r.find(live); return { ...r, items: res.items, groups: res.groups, bytes: res.items.reduce((s, f) => s + f.size, 0) }; });
  }

  /* ---------- rendering ---------- */
  function renderSummary() {
    const live = state.files.filter(f => !state.trashed.has(f.id));
    const used = state.quota ? state.quota.usage : live.reduce((s, f) => s + f.size, 0);
    const limit = state.quota && state.quota.limit ? state.quota.limit : 0;
    const uniq = new Map(); state.sweeps.forEach(s => s.items.forEach(f => uniq.set(f.id, f)));
    const reclaim = [...uniq.values()].reduce((s, f) => s + f.size, 0);
    $('usedTxt').textContent = fmt(used);
    $('quotaTxt').textContent = limit ? 'of ' + fmt(limit) + ' used' : 'used';
    const C = 2 * Math.PI * 50, base = limit || used || 1;
    const usedFrac = Math.min(1, used / base), sweepFrac = Math.min(usedFrac, reclaim / base);
    $('ringUsed').style.strokeDasharray = `${C * usedFrac} ${C}`;
    $('ringSweep').style.strokeDasharray = `${C * sweepFrac} ${C}`;
    $('ringSweep').style.strokeDashoffset = -C * (usedFrac - sweepFrac);
    $('canFree').textContent = fmt(reclaim);
    $('nFiles').textContent = live.length.toLocaleString();
    $('nSweep').textContent = uniq.size.toLocaleString();
    $('whoTxt').textContent = state.demo ? 'Sample Drive (not real files)' : (state.user ? state.user + '’s Drive' : 'Your Drive');
    $('demoNote').textContent = state.demo ? 'This is made-up sample data, so sweeping here changes nothing real. Connect your Drive to clean it for real.' : '';
    // type bar
    const byType = {}; live.forEach(f => byType[f.kind[0]] = (byType[f.kind[0]] || 0) + f.size);
    const total = Object.values(byType).reduce((a, b) => a + b, 0) || 1;
    const order = Object.entries(byType).sort((a, b) => b[1] - a[1]).filter(e => e[1] > 0);
    $('types').innerHTML = order.map(([k, v]) => `<i style="width:${(v / total * 100).toFixed(2)}%;background:${TYPE_COLORS[k]}" title="${TYPE_NAMES[k]}: ${fmt(v)}"></i>`).join('');
    let lg = $('types').nextElementSibling;
    if (!lg || !lg.classList.contains('legend')) { lg = document.createElement('div'); lg.className = 'legend'; $('types').after(lg); }
    lg.innerHTML = order.slice(0, 6).map(([k, v]) => `<span><i style="background:${TYPE_COLORS[k]}"></i>${TYPE_NAMES[k]} ${fmt(v)}</span>`).join('');
  }

  function renderSweeps() {
    const max = Math.max(1, ...state.sweeps.map(s => s.bytes));
    const sorted = [...state.sweeps].sort((a, b) => (b.items.length > 0) - (a.items.length > 0) || b.bytes - a.bytes);
    $('sweeps').innerHTML = sorted.map(s => {
      const empty = !s.items.length;
      const count = s.groups ? `${s.items.length} extra cop${s.items.length === 1 ? 'y' : 'ies'}` : `${s.items.length} file${s.items.length === 1 ? '' : 's'}`;
      return `<button class="sweep-card${empty ? ' empty' : ''}" data-id="${s.id}" ${empty ? 'disabled' : ''}>
        ${empty && state.files.length ? '<span class="done">All clear</span>' : ''}
        <span class="ico" style="background:${s.bg}">${s.ico}</span>
        <h3>${s.title}</h3><p>${s.why}</p>
        <span class="amt"><b>${fmt(s.bytes)}</b><span>${empty ? 'nothing here' : count}</span></span>
        <span class="meter"><i style="width:${(s.bytes / max * 100).toFixed(1)}%;background:${s.color}"></i></span>
      </button>`;
    }).join('');
  }

  function fileRow(f, keep) {
    const k = f.kind; const checked = state.sel.has(f.id);
    const when = f.viewed ? 'opened ' + ago(f.viewed) : 'never opened · changed ' + ago(f.modified);
    const name = f.link ? `<a href="${esc(f.link)}" target="_blank" rel="noopener">${esc(f.name)}</a>` : esc(f.name);
    return `<li data-id="${f.id}" class="${checked ? 'sel' : ''}">
      <input type="checkbox" ${checked ? 'checked' : ''} aria-label="Select ${esc(f.name)}">
      <span class="ft" style="background:${k[2]}">${esc(k[1])}</span>
      <span class="fn"><b>${name}${keep ? '<span class="keep">keep</span>' : ''}</b><span>${when}</span></span>
      <span class="fs">${fmt(f.size)}</span></li>`;
  }

  function renderDetail() {
    const s = state.sweeps.find(x => x.id === state.open); if (!s) return;
    $('dTitle').textContent = s.title; $('dWhy').textContent = s.why;
    const q = $('filterIn').value.trim().toLowerCase(), sort = $('sortSel').value;
    const cmp = { size: (a, b) => b.size - a.size, old: (a, b) => Math.max(a.viewed, a.modified) - Math.max(b.viewed, b.modified), name: (a, b) => a.name.localeCompare(b.name) }[sort];
    let html = '', shown = 0, pool = [];
    if (s.groups) {
      for (const g of s.groups) {
        const live = g.filter(f => !state.trashed.has(f.id)); if (live.length < 2) continue;
        if (q && !live.some(f => f.name.toLowerCase().includes(q))) continue;
        if (shown >= state.shown) { shown++; continue; }
        html += `<li class="grp"><span>${live.length} identical copies · ${fmt(live[0].size)} each</span><span>${fmt(live[0].size * (live.length - 1))} to gain</span></li>`;
        live.forEach((f, i) => { html += fileRow(f, i === 0); if (i) pool.push(f); });
        shown++;
      }
    } else {
      pool = s.items.filter(f => !q || f.name.toLowerCase().includes(q)).sort(cmp);
      html = pool.slice(0, state.shown).map(f => fileRow(f)).join('');
      shown = pool.length;
    }
    $('files').innerHTML = html || '<li class="grp"><span>Nothing matches that filter.</span><span></span></li>';
    $('moreBtn').classList.toggle('hidden', shown <= state.shown);
    $('allChk').checked = pool.length > 0 && pool.every(f => state.sel.has(f.id));
    $('allChk').dataset.pool = pool.map(f => f.id).join(',');
  }

  function renderTray() {
    const n = state.sel.size;
    $('tray').classList.toggle('hidden', !n);
    if (!n) return;
    let b = 0; state.sel.forEach(id => { const f = state.byId.get(id); if (f) b += f.size; });
    $('trayN').textContent = n + ' file' + (n === 1 ? '' : 's');
    $('traySize').textContent = fmt(b);
  }

  function renderAll() { analyse(); renderSummary(); renderSweeps(); if (state.open) renderDetail(); renderTray(); }

  /* ---------- events ---------- */
  $('sweeps').addEventListener('click', e => {
    const c = e.target.closest('.sweep-card'); if (!c || c.disabled) return;
    state.open = c.dataset.id; state.shown = 200; $('filterIn').value = '';
    $('sweeps').classList.add('hidden'); $('detail').classList.remove('hidden');
    renderDetail(); window.scrollTo({ top: $('detail').offsetTop - 20, behavior: 'smooth' });
  });
  $('backBtn').addEventListener('click', () => { state.open = null; $('detail').classList.add('hidden'); $('sweeps').classList.remove('hidden'); renderSweeps(); });
  $('files').addEventListener('change', e => {
    const li = e.target.closest('li[data-id]'); if (!li) return;
    e.target.checked ? state.sel.add(li.dataset.id) : state.sel.delete(li.dataset.id);
    li.classList.toggle('sel', e.target.checked); renderTray();
    const pool = ($('allChk').dataset.pool || '').split(',').filter(Boolean);
    $('allChk').checked = pool.length > 0 && pool.every(id => state.sel.has(id));
  });
  $('files').addEventListener('click', e => {
    if (e.target.closest('input,a')) return;
    const box = e.target.closest('li[data-id]')?.querySelector('input');
    if (box) { box.checked = !box.checked; box.dispatchEvent(new Event('change', { bubbles: true })); }
  });
  $('allChk').addEventListener('change', e => {
    const pool = ($('allChk').dataset.pool || '').split(',').filter(Boolean);
    pool.forEach(id => e.target.checked ? state.sel.add(id) : state.sel.delete(id));
    renderDetail(); renderTray();
  });
  $('sortSel').addEventListener('change', renderDetail);
  $('filterIn').addEventListener('input', () => { state.shown = 200; renderDetail(); });
  $('moreBtn').addEventListener('click', () => { state.shown += 300; renderDetail(); });
  $('clearSel').addEventListener('click', () => { state.sel.clear(); renderTray(); if (state.open) renderDetail(); });

  $('sweepBtn').addEventListener('click', () => {
    const files = [...state.sel].map(id => state.byId.get(id)).filter(Boolean).sort((a, b) => b.size - a.size);
    $('cTitle').textContent = `Move ${files.length} file${files.length === 1 ? '' : 's'} (${fmt(files.reduce((s, f) => s + f.size, 0))}) to the trash?`;
    $('cBody').textContent = state.demo ? 'These are sample files, so nothing real changes.' : 'They stay in your Drive trash for 30 days, so you can restore them any time before then.';
    $('cPeek').innerHTML = files.slice(0, 40).map(f => `<li>${esc(f.name)} · ${fmt(f.size)}</li>`).join('') + (files.length > 40 ? `<li>…and ${files.length - 40} more</li>` : '');
    $('confirm').classList.remove('hidden'); $('cYes').focus();
  });
  $('cNo').addEventListener('click', () => $('confirm').classList.add('hidden'));
  $('confirm').addEventListener('click', e => { if (e.target === $('confirm')) $('confirm').classList.add('hidden'); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('confirm').classList.add('hidden'); });
  $('cYes').addEventListener('click', doSweep);
  $('undoBtn').addEventListener('click', undo);

  async function setTrashed(ids, trashed, onEach) {
    const ok = [], bad = [];
    if (state.demo) { await new Promise(r => setTimeout(r, 400)); ids.forEach(id => { ok.push(id); onEach && onEach(); }); return { ok, bad }; }
    let i = 0;
    async function worker() {
      while (i < ids.length) {
        const id = ids[i++];
        try {
          const r = await gfetch(`${API}/files/${encodeURIComponent(id)}?fields=id,trashed`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed }) });
          (r.ok ? ok : bad).push(id);
        } catch { bad.push(id); }
        onEach && onEach();
      }
    }
    await Promise.all(Array.from({ length: Math.min(6, ids.length) }, worker));
    return { ok, bad };
  }

  async function doSweep() {
    $('confirm').classList.add('hidden');
    const ids = [...state.sel]; let done = 0;
    const btn = $('sweepBtn'); btn.disabled = true;
    const { ok, bad } = await setTrashed(ids, true, () => { done++; btn.textContent = `Sweeping ${done}/${ids.length}…`; });
    btn.disabled = false; btn.textContent = 'Sweep to trash';
    // animate rows out
    document.querySelectorAll('#files li[data-id]').forEach(li => { if (ok.includes(li.dataset.id)) li.classList.add('out'); });
    dust($('tray'));
    const bytes = ok.reduce((s, id) => s + ((state.byId.get(id) || {}).size || 0), 0);
    ok.forEach(id => { state.trashed.add(id); state.sel.delete(id); });
    state.lastSwept = ok;
    setTimeout(() => {
      renderAll();
      if (state.open && !state.sweeps.find(s => s.id === state.open).items.length) $('backBtn').click();
    }, 420);
    toast(bad.length ? `Swept ${ok.length} files (${fmt(bytes)}). ${bad.length} couldn't be moved: you may not own them.` : `Swept ${ok.length} file${ok.length === 1 ? '' : 's'} · ${fmt(bytes)} freed after you empty the trash`, true);
  }

  async function undo() {
    const ids = state.lastSwept; if (!ids.length) return;
    $('toast').classList.add('hidden');
    const { ok } = await setTrashed(ids, false);
    ok.forEach(id => state.trashed.delete(id)); state.lastSwept = [];
    renderAll(); toast(`Restored ${ok.length} file${ok.length === 1 ? '' : 's'}`, false);
  }

  let toastT;
  function toast(msg, canUndo) {
    $('toastTxt').textContent = msg; $('undoBtn').classList.toggle('hidden', !canUndo);
    $('toast').classList.remove('hidden'); clearTimeout(toastT);
    toastT = setTimeout(() => $('toast').classList.add('hidden'), canUndo ? 9000 : 3500);
  }

  function dust(from) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = from.getBoundingClientRect(), cols = ['#f2b84b', '#d4693b', '#3d7fb8', '#8a4f8f', '#24573f'];
    for (let i = 0; i < 26; i++) {
      const d = document.createElement('i'); d.className = 'dust';
      d.style.left = r.left + r.width * Math.random() + 'px'; d.style.top = r.top + r.height / 2 + 'px'; d.style.background = cols[i % 5];
      document.body.appendChild(d);
      const a = Math.random() * Math.PI - Math.PI, v = 80 + Math.random() * 140;
      d.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v}px) scale(.2)`, opacity: 0 }], { duration: 700 + Math.random() * 400, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => d.remove();
    }
  }

  /* ---------- Google sign-in ---------- */
  const clientId = () => BUILT_IN_CLIENT_ID || localStorage.getItem('drive-sweep-cid') || '';
  $('originHint').textContent = location.origin;
  $('connectBtn').addEventListener('click', () => {
    if (!clientId()) { $('setup').classList.remove('hidden'); $('setup').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('cidInput').focus({ preventScroll: true }); return; }
    signIn();
  });
  $('cidForm').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('cidInput').value.trim();
    if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)) { $('cidInput').setCustomValidity('That doesn\'t look like a client ID. It ends in .apps.googleusercontent.com'); $('cidInput').reportValidity(); return; }
    $('cidInput').setCustomValidity(''); localStorage.setItem('drive-sweep-cid', v); signIn();
  });
  $('cidInput').addEventListener('input', () => $('cidInput').setCustomValidity(''));

  function loadGis() {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = res; s.onerror = () => rej(new Error('Could not load Google sign-in')); document.head.appendChild(s); });
  }
  let tokenClient;
  async function signIn() {
    try { await loadGis(); } catch (e) { toast(e.message, false); return; }
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: clientId(), scope: SCOPE,
      callback: r => { if (r.error) { toast('Google said: ' + r.error, false); return; } state.token = r.access_token; state.demo = false; scan(); },
      error_callback: e => toast(e.type === 'popup_closed' ? 'The Google window was closed.' : 'Sign-in failed: ' + (e.message || e.type), false)
    });
    tokenClient.requestAccessToken({ prompt: '' });
  }
  async function gfetch(url, opt = {}) {
    const r = await fetch(url, { ...opt, headers: { ...(opt.headers || {}), Authorization: 'Bearer ' + state.token } });
    if (r.status === 401) throw new Error('Your Google session ran out. Connect again.');
    return r;
  }
  $('signOut').addEventListener('click', () => {
    if (state.token && window.google) google.accounts.oauth2.revoke(state.token, () => {});
    Object.assign(state, { token: null, demo: false, files: [], sel: new Set(), trashed: new Set(), open: null });
    $('signOut').classList.add('hidden'); $('tray').classList.add('hidden'); show('start');
  });

  async function scan() {
    show('scanning'); $('scanTitle').textContent = 'Reading your Drive…'; $('scanCount').textContent = '0 files';
    try {
      const about = await (await gfetch(`${API}/about?fields=user(displayName),storageQuota`)).json();
      state.quota = about.storageQuota ? { usage: +about.storageQuota.usage, limit: +about.storageQuota.limit || 0 } : null;
      state.user = about.user ? about.user.displayName.split(' ')[0] : '';
      const files = []; let page = '';
      do {
        const q = encodeURIComponent("trashed = false and 'me' in owners and mimeType != 'application/vnd.google-apps.folder'");
        const r = await gfetch(`${API}/files?q=${q}&pageSize=1000&fields=${encodeURIComponent(FIELDS)}&spaces=drive${page ? '&pageToken=' + page : ''}`);
        if (!r.ok) throw new Error('Drive returned ' + r.status + '. Is the Drive API turned on for your project?');
        const j = await r.json();
        (j.files || []).forEach(f => files.push(normalise(f)));
        $('scanCount').textContent = files.length.toLocaleString() + ' files';
        page = j.nextPageToken;
      } while (page);
      load(files);
    } catch (e) { show('start'); toast(e.message, false); }
  }

  function load(files) {
    files.forEach(f => f.kind = kind(f));
    state.files = files; state.byId = new Map(files.map(f => [f.id, f]));
    state.sel = new Set(); state.trashed = new Set(); state.open = null;
    $('detail').classList.add('hidden'); $('sweeps').classList.remove('hidden');
    $('signOut').classList.remove('hidden'); $('signOut').textContent = state.demo ? 'Exit sample' : 'Disconnect';
    $('scanTitle').textContent = 'Sorting the pile…';
    setTimeout(() => { show('results'); renderAll(); window.scrollTo(0, 0); }, 500);
  }

  /* ---------- sample Drive ---------- */
  function sample() {
    let s = 20240611; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const pick = a => a[Math.floor(rnd() * a.length)], MB = 2 ** 20;
    const t = (yMin, yMax) => NOW - (yMin + rnd() * (yMax - yMin)) * 365 * DAY;
    const files = []; let n = 0;
    const add = (name, mimeType, size, created, opened, extra = {}) => {
      const f = { id: 's' + (n++), name, mimeType, size: Math.round(size), md5: 'm' + n, created, modified: created + rnd() * 3 * DAY, viewed: opened, link: '', ...extra };
      files.push(f); return f;
    };
    for (let i = 0; i < 470; i++) { const c = t(0, 8); add(`IMG_${2000 + i * 7}.JPG`, 'image/jpeg', (2 + rnd() * 5) * MB, c, rnd() < .3 ? c + rnd() * 400 * DAY : 0); }
    for (let i = 0; i < 180; i++) { const c = t(0, 5); add(pick(['Screenshot_', 'Screenshot ', 'Screen Shot ']) + new Date(c).toISOString().slice(0, 10) + '_' + (100 + i) + '.png', 'image/png', (.2 + rnd() * 2) * MB, c, rnd() < .15 ? c : 0); }
    for (let i = 0; i < 38; i++) { const c = t(0, 7); add(pick(['VID_', 'MOV_', 'Wedding_', 'Trip_', 'Screen Recording ']) + (1000 + i) + '.mp4', 'video/mp4', (40 + rnd() * rnd() * 520) * MB, c, rnd() < .25 ? c + 20 * DAY : 0); }
    const inst = ['Zoom_Installer.exe', 'ChromeSetup.exe', 'jdk-17_windows-x64.msi', 'android-studio.exe', 'node-v18.msi', 'VLC.dmg', 'ubuntu-22.04-desktop.iso', 'WhatsApp.apk', 'Photoshop_Setup.exe', 'project_backup.zip', 'college_notes.rar', 'old_laptop_backup.7z', 'drivers.zip', 'Minecraft.apk', 'Office2019.iso'];
    inst.forEach(nm => { const c = t(.4, 6); add(nm, /\.zip$/.test(nm) ? 'application/zip' : 'application/octet-stream', (nm.endsWith('.iso') ? 700 + rnd() * 900 : 15 + rnd() * 180) * MB, c, 0); });
    const docs = ['Resume', 'Offer letter', 'Semester 5 marksheet', 'Aadhaar', 'Rent agreement', 'Bank statement', 'Train ticket', 'Insurance policy', 'Lab manual', 'DBMS notes', 'Project report', 'Invoice'];
    for (let i = 0; i < 160; i++) { const c = t(0, 7); add(pick(docs) + (rnd() < .4 ? ' ' + (2017 + Math.floor(rnd() * 9)) : '') + '.pdf', 'application/pdf', (.1 + rnd() * rnd() * 14) * MB, c, rnd() < .5 ? c + rnd() * 200 * DAY : 0); }
    for (let i = 0; i < 90; i++) { const c = t(0, 6); add(pick(['Untitled document', 'Untitled spreadsheet', 'Meeting notes', 'Budget', 'Trip plan', 'Ideas', 'Untitled presentation']), pick(['application/vnd.google-apps.document', 'application/vnd.google-apps.spreadsheet', 'application/vnd.google-apps.presentation']), 0, c, rnd() < .5 ? c : 0, { md5: '' }); }
    files.forEach(f => { if (/^Untitled/.test(f.name) && rnd() < .7) f.modified = f.created + 30000; });
    for (let i = 0; i < 40; i++) { const c = t(0, 6); add(pick(['Song ', 'Voice note ', 'Recording ']) + (i + 1) + '.mp3', 'audio/mpeg', (3 + rnd() * 9) * MB, c, rnd() < .3 ? c : 0); }
    for (let i = 0; i < 6; i++) add('empty' + (i ? ' (' + i + ')' : '') + '.txt', 'text/plain', 0, t(1, 5), 0, { md5: '' });
    // duplicates and "Copy of"
    const originals = files.filter(f => f.size > 1 * MB && rnd() < .14);
    originals.forEach(o => {
      const copies = rnd() < .2 ? 3 : 1;
      for (let k = 0; k < copies; k++) {
        const nm = rnd() < .4 ? 'Copy of ' + o.name : rnd() < .5 ? o.name.replace(/(\.[a-z0-9]+)$/i, ` (${k + 1})$1`) : o.name;
        add(nm, o.mimeType, o.size, o.created + (k + 1) * rnd() * 300 * DAY, 0, { md5: o.md5 });
      }
    });
    files.forEach(f => { if (f.size && f.modified > NOW) f.modified = NOW - DAY; });
    const usage = files.reduce((a, f) => a + f.size, 0) + 1.1 * 2 ** 30; // plus Gmail and Photos
    return { files, quota: { usage, limit: Math.max(15 * 2 ** 30, usage * 1.02) } };
  }
  $('demoBtn').addEventListener('click', () => {
    state.demo = true; state.user = ''; show('scanning');
    const { files, quota } = sample(); state.quota = quota;
    const t0 = performance.now(); const step = () => { const i = Math.min(files.length, Math.round(files.length * (performance.now() - t0) / 900)); $('scanCount').textContent = i.toLocaleString() + ' files'; i < files.length ? setTimeout(step, 30) : load(files); };
    step();
  });

  /* ---------- hero pile ---------- */
  const PILE = [['IMG_4821 (1).JPG', '3.1 MB', '#3d7fb8'], ['Wedding_full.mp4', '1.4 GB', '#d4693b'], ['Copy of Resume.pdf', '220 KB', '#b8402f'], ['ChromeSetup.exe', '1.3 MB', '#8a4f8f'],
    ['Screenshot_2021-03-04.png', '890 KB', '#3d7fb8'], ['Untitled document', '0 B', '#24573f'], ['ubuntu-22.04.iso', '4.7 GB', '#8a4f8f'], ['Trip_1043.mp4', '612 MB', '#d4693b'],
    ['old_laptop_backup.7z', '2.2 GB', '#8a4f8f'], ['Screen Recording 12.mov', '380 MB', '#d4693b']];
  const pile = $('pile');
  function chip(i) {
    const [nm, sz, c] = PILE[i % PILE.length], el = document.createElement('div');
    el.className = 'chip'; el.innerHTML = `<i style="background:${c}"></i>${nm} <small>${sz}</small>`;
    const x = 4 + Math.random() * 46, y = 6 + (i % 7) * 12.5;
    el.style.left = x + '%'; el.style.top = y + '%'; el.style.transform = `rotate(${(Math.random() - .5) * 10}deg)`;
    pile.appendChild(el); return el;
  }
  for (let i = 0; i < 7; i++) chip(i);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let k = 7;
    setInterval(() => {
      if (document.hidden || $('start').classList.contains('hidden')) return;
      const first = pile.querySelector('.chip:not(.gone)'); if (!first) return;
      first.classList.add('gone'); setTimeout(() => first.remove(), 1000);
      setTimeout(() => { const c = chip(k++); c.style.opacity = 0; requestAnimationFrame(() => { c.style.opacity = 1; }); }, 700);
    }, 1600);
  }

  /* ---------- the Apps Script version ---------- */
  fetch('sweep.gs').then(r => r.text()).then(t => { $('scriptBox').textContent = t; }).catch(() => { $('scriptBox').textContent = 'Could not load the script. Use the download button.'; });
  $('copyScript').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('scriptBox').textContent); $('copyScript').textContent = 'Copied ✓'; }
    catch { const r = document.createRange(); r.selectNodeContents($('scriptBox')); getSelection().removeAllRanges(); getSelection().addRange(r); $('copyScript').textContent = 'Selected: press Ctrl+C'; }
    setTimeout(() => { $('copyScript').textContent = 'Copy the script'; }, 2500);
  });
})();
