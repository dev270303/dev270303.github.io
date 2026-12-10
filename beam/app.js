/* Beam: device-to-device file transfer over a WebRTC data channel (PeerJS for signalling). */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const PREFIX = 'beam-v1-';
  const CHUNK = 64 * 1024, HIGH = 8 * 1024 * 1024, LOW = 1024 * 1024;
  const WORDS = ['amber', 'basil', 'cedar', 'comet', 'coral', 'delta', 'ember', 'fable', 'fern', 'flint', 'frost', 'gecko', 'ginger', 'harbor', 'hazel', 'honey',
    'indigo', 'jade', 'juniper', 'kiwi', 'lemon', 'lilac', 'lotus', 'lunar', 'maple', 'mango', 'meadow', 'mint', 'nova', 'oasis', 'olive', 'onyx',
    'orbit', 'otter', 'panda', 'pearl', 'pepper', 'pixel', 'plum', 'polar', 'quartz', 'raven', 'river', 'robin', 'saffron', 'sage', 'solar', 'spruce',
    'storm', 'sunny', 'tango', 'tiger', 'topaz', 'tulip', 'velvet', 'violet', 'willow', 'zephyr', 'cobalt', 'dune', 'ivory', 'koala', 'lynx', 'wren'];

  /* ---------- this device ---------- */
  function device() {
    const u = navigator.userAgent;
    if (/iPhone/.test(u)) return ['iPhone', 'phone'];
    if (/iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) return ['iPad', 'tablet'];
    if (/Android/.test(u)) return [/Mobile/.test(u) ? 'Android phone' : 'Android tablet', /Mobile/.test(u) ? 'phone' : 'tablet'];
    if (/Macintosh/.test(u)) return ['Mac', 'laptop'];
    if (/Windows/.test(u)) return ['Windows PC', 'laptop'];
    if (/CrOS/.test(u)) return ['Chromebook', 'laptop'];
    if (/Linux/.test(u)) return ['Linux PC', 'laptop'];
    return ['This device', 'laptop'];
  }
  const ICONS = {
    phone: '<svg viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10.5 18.5h3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    tablet: '<svg viewBox="0 0 24 24"><rect x="4" y="2.5" width="16" height="19" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10.5 18.5h3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    laptop: '<svg viewBox="0 0 24 24"><rect x="4.5" y="5" width="15" height="10.5" rx="1.8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2 19h20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  };
  const [myName, myKind] = device();
  $('meName').textContent = myName; $('nameMe').textContent = 'This ' + (myName === 'This device' ? 'device' : myName);
  $('glyphMe').innerHTML = ICONS[myKind];

  /* ---------- helpers ---------- */
  const fmt = b => { const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (b >= 1024 && i < 3) { b /= 1024; i++; } return (i && b < 10 ? b.toFixed(1) : Math.round(b)) + ' ' + u[i]; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  let toastT;
  const toast = m => { $('toast').textContent = m; $('toast').classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.add('hidden'), 3200); };
  const randCode = () => { const r = crypto.getRandomValues(new Uint32Array(3)); return `${WORDS[r[0] % 64]}-${WORDS[r[1] % 64]}-${10 + r[2] % 90}`; };
  const cleanCode = s => s.toLowerCase().trim().replace(/^.*#/, '').replace(/[\s_]+/g, '-').replace(/[^a-z0-9-]/g, '');
  const roomUrl = c => location.origin + location.pathname + '#' + c;

  /* ---------- state ---------- */
  let peer = null, conn = null, code = '', role = 'host', them = { name: 'Other device', kind: 'laptop' };
  const queue = []; let sending = false;
  let incoming = null; // { id, name, size, type, got, parts, li, t0 }

  /* ---------- pairing ---------- */
  function showQR(c) {
    const url = roomUrl(c);
    const q = qrcode(0, 'M'); q.addData(url); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) d += `M${k + .1},${r + .1}h.8v.8h-.8z`;
    $('qr').innerHTML = `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><defs><linearGradient id="qg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2a1640"/><stop offset="1" stop-color="#0d2a3a"/></linearGradient></defs><path d="${d}" fill="url(#qg)"/></svg>`;
    $('words').textContent = c;
    $('shortUrl').textContent = location.host + location.pathname.replace(/index\.html$/, '');
  }

  function host() {
    role = 'host'; code = randCode();
    if (peer) peer.destroy();
    peer = new Peer(PREFIX + code, { debug: 0 });
    peer.on('open', () => { showQR(code); setPair('Waiting for your other device'); });
    peer.on('connection', c => {
      if (conn && conn.open) { c.on('open', () => { c.send(JSON.stringify({ t: 'busy' })); setTimeout(() => c.close(), 300); }); return; }
      attach(c);
    });
    peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => peer.reconnect(), 1000); });
    peer.on('error', e => {
      if (e.type === 'unavailable-id') host();
      else if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error') setPair('Can\'t reach the pairing server. Check your connection.', true);
      else console.warn('peer', e.type);
    });
  }

  function join(c) {
    c = cleanCode(c);
    if (!/^[a-z]+-[a-z]+-\d{2}$/.test(c)) { toast('Codes look like tiger-mango-42'); return; }
    role = 'guest'; code = c;
    if (peer) peer.destroy();
    setPair('Connecting to ' + c + '…');
    $('words').textContent = c;
    peer = new Peer({ debug: 0 });
    peer.on('open', () => {
      const cn = peer.connect(PREFIX + c, { reliable: true, serialization: 'raw' });
      attach(cn);
      setTimeout(() => { if (!cn.open) { setPair('No device is waiting with that code. Check it on the other screen.', true); } }, 12000);
    });
    peer.on('error', e => {
      if (e.type === 'peer-unavailable') setPair('No device is waiting with that code. Check it on the other screen.', true);
      else if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error') setPair('Can\'t reach the pairing server. Check your connection.', true);
      else console.warn('peer', e.type);
    });
  }

  function setPair(msg, bad) { $('pairState').innerHTML = `<span class="pulse"></span>${esc(msg)}`; $('pairState').classList.toggle('bad', !!bad); }

  function attach(c) {
    c.on('open', () => {
      conn = c;
      const dc = c.dataChannel; dc.binaryType = 'arraybuffer'; dc.bufferedAmountLowThreshold = LOW;
      c.send(JSON.stringify({ t: 'hello', name: myName, kind: myKind }));
      $('pair').classList.add('hidden'); $('linked').classList.remove('hidden');
      $('linkState').textContent = 'Connected'; $('linkState').classList.remove('lost');
      if (role === 'guest') history.replaceState(null, '', location.pathname);
      fx.layout(); pump();
    });
    c.on('data', onData);
    c.on('close', lost);
    c.on('error', () => lost());
  }

  function lost() {
    if (!conn) return;
    conn = null; sending = false;
    if (incoming) { incoming.li.querySelector('.meta span').textContent = 'Interrupted'; incoming = null; }
    $('linkState').textContent = 'Disconnected'; $('linkState').classList.add('lost'); $('themSub').textContent = 'left';
    toast(them.name + ' disconnected');
    if (role === 'host') { setTimeout(() => { if (!conn) { $('linked').classList.add('hidden'); $('pair').classList.remove('hidden'); setPair('Waiting for your other device'); } }, 2500); }
    else setTimeout(() => { if (!conn) join(code); }, 2000);
  }

  /* ---------- protocol ---------- */
  function onData(d) {
    if (typeof d === 'string') {
      let m; try { m = JSON.parse(d); } catch { return; }
      if (m.t === 'hello') {
        them = { name: String(m.name || 'Other device').slice(0, 30), kind: ICONS[m.kind] ? m.kind : 'laptop' };
        $('nameThem').textContent = them.name; $('glyphThem').innerHTML = ICONS[them.kind]; $('themSub').textContent = 'connected';
        toast('Linked with ' + them.name); buzz(30);
      } else if (m.t === 'busy') { toast('That device is already linked to someone else.'); setPair('That device is busy', true); }
      else if (m.t === 'file') {
        incoming = { id: m.id, name: String(m.name).slice(0, 200), size: +m.size || 0, type: String(m.type || ''), got: 0, parts: [], t0: performance.now() };
        incoming.li = addItem('in', incoming.name, incoming.size, incoming.type);
        $('orbThem').classList.add('busy');
      } else if (m.t === 'end' && incoming) {
        const f = incoming; incoming = null; $('orbThem').classList.remove('busy');
        const blob = new Blob(f.parts, { type: f.type || 'application/octet-stream' });
        finishIn(f, blob);
      } else if (m.t === 'text') {
        addText('in', String(m.text).slice(0, 20000)); buzz(20);
      }
      return;
    }
    if (!incoming) return;
    incoming.parts.push(d); incoming.got += d.byteLength;
    fx.flow(-1, d.byteLength);
    progress(incoming.li, incoming.got, incoming.size, incoming.t0);
  }

  async function waitDrain(dc) {
    if (dc.bufferedAmount < HIGH) return;
    await new Promise(r => { const h = () => { dc.removeEventListener('bufferedamountlow', h); r(); }; dc.addEventListener('bufferedamountlow', h); });
  }

  async function pump() {
    if (sending || !conn) return;
    sending = true;
    while (queue.length && conn) {
      const job = queue[0];
      try {
        if (job.text != null) { conn.send(JSON.stringify({ t: 'text', text: job.text })); }
        else {
          const f = job.file, dc = conn.dataChannel, t0 = performance.now();
          conn.send(JSON.stringify({ t: 'file', id: job.id, name: f.name, size: f.size, type: f.type }));
          $('orbMe').classList.add('busy');
          for (let o = 0; o < f.size && conn; o += CHUNK) {
            const buf = await f.slice(o, o + CHUNK).arrayBuffer();
            await waitDrain(dc); if (!conn) break;
            dc.send(buf);
            fx.flow(1, buf.byteLength);
            progress(job.li, Math.min(f.size, o + CHUNK), f.size, t0);
          }
          if (conn) { conn.send(JSON.stringify({ t: 'end', id: job.id })); finishOut(job); }
          $('orbMe').classList.remove('busy');
        }
      } catch (e) { console.warn(e); toast('Sending stopped: ' + e.message); break; }
      queue.shift();
    }
    sending = false;
  }

  function sendFiles(list) {
    const files = [...list].filter(f => f.size >= 0);
    if (!files.length) return;
    if (!conn) { toast('Link a device first'); return; }
    files.forEach(f => { const id = Math.random().toString(36).slice(2); queue.push({ id, file: f, li: addItem('out', f.name, f.size, f.type, f) }); });
    pump();
  }

  /* ---------- feed ---------- */
  const extOf = n => (/\.([a-z0-9]{1,4})$/i.exec(n) || [, 'file'])[1].toUpperCase();
  function addItem(dir, name, size, type, file) {
    const empty = $('feed').querySelector('.empty'); if (empty) empty.remove();
    const li = document.createElement('li'); li.className = 'item ' + dir;
    li.innerHTML = `<span class="thumb">${extOf(name)}</span><span class="meta"><b>${esc(name)}</b><span>${dir === 'in' ? 'Arriving' : 'Waiting'} · ${fmt(size)}</span><span class="bar-p"><i></i></span></span><span class="act"></span>`;
    if (file && /^image\//.test(type)) thumb(li, URL.createObjectURL(file), 'img');
    $('feed').prepend(li); return li;
  }
  function thumb(li, url, tag) { const el = document.createElement(tag); el.src = url; if (tag === 'video') { el.muted = true; el.playsInline = true; } el.alt = ''; li.querySelector('.thumb').replaceChildren(el); }
  function progress(li, got, size, t0) {
    const pct = size ? got / size * 100 : 100, secs = (performance.now() - t0) / 1000;
    li.querySelector('.bar-p i').style.width = pct.toFixed(1) + '%';
    li.querySelector('.meta span').textContent = `${Math.floor(pct)}% · ${fmt(got)} of ${fmt(size)}${secs > .4 ? ' · ' + fmt(got / secs) + '/s' : ''}`;
  }
  const received = [];
  function finishIn(f, blob) {
    const url = URL.createObjectURL(blob), li = f.li; li.classList.add('done');
    const secs = (performance.now() - f.t0) / 1000;
    li.querySelector('.meta span').textContent = `Arrived · ${fmt(f.size)}${secs > .5 ? ' in ' + secs.toFixed(1) + 's' : ''}`;
    if (/^image\//.test(f.type)) thumb(li, url, 'img'); else if (/^video\//.test(f.type)) thumb(li, url, 'video');
    const a = document.createElement('a'); a.className = 'btn solid'; a.href = url; a.download = f.name; a.textContent = 'Save';
    a.style.display = 'inline-grid'; a.style.placeItems = 'center'; a.style.textDecoration = 'none';
    li.querySelector('.act').append(a);
    if (/^(image|video|audio)\/|pdf|text\//.test(f.type)) { const o = document.createElement('a'); o.className = 'btn'; o.href = url; o.target = '_blank'; o.rel = 'noopener'; o.textContent = 'Open'; o.style.cssText = 'display:inline-grid;place-items:center;text-decoration:none'; li.querySelector('.act').prepend(o); }
    received.push(a); $('saveAll').classList.toggle('hidden', received.length < 2);
    buzz([20, 40, 20]);
  }
  function finishOut(job) {
    const li = job.li; li.classList.add('done');
    li.querySelector('.meta span').textContent = `Sent · ${fmt(job.file.size)}`;
  }
  function addText(dir, text) {
    const empty = $('feed').querySelector('.empty'); if (empty) empty.remove();
    const li = document.createElement('li'); li.className = 'item text done ' + dir;
    const isUrl = /^https?:\/\/\S+$/i.test(text.trim());
    li.innerHTML = `<span class="thumb">${isUrl ? 'LINK' : 'NOTE'}</span><span class="meta"><b>${isUrl ? `<a href="${esc(text.trim())}" target="_blank" rel="noopener">${esc(text)}</a>` : esc(text)}</b><span>${dir === 'in' ? 'From ' + esc(them.name) : 'Sent'}</span></span><span class="act"><button class="btn">Copy</button></span>`;
    li.querySelector('button').onclick = async e => { try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Press and hold to copy'; } };
    $('feed').prepend(li);
  }
  $('saveAll').addEventListener('click', async () => { for (const a of received) { a.click(); await new Promise(r => setTimeout(r, 350)); } });
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };

  /* ---------- inputs ---------- */
  $('fileIn').addEventListener('change', e => { sendFiles(e.target.files); e.target.value = ''; });
  $('noteForm').addEventListener('submit', e => {
    e.preventDefault(); const t = $('noteIn').value.trim(); if (!t) return;
    if (!conn) { toast('Link a device first'); return; }
    queue.push({ text: t }); addText('out', t); $('noteIn').value = ''; pump();
  });
  let depth = 0;
  addEventListener('dragenter', e => { if (!conn || !e.dataTransfer.types.includes('Files')) return; e.preventDefault(); depth++; $('veil').classList.remove('hidden'); $('veilN').textContent = 'to ' + them.name; });
  addEventListener('dragover', e => { if (conn) e.preventDefault(); });
  addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; $('veil').classList.add('hidden'); } });
  addEventListener('drop', e => { e.preventDefault(); depth = 0; $('veil').classList.add('hidden'); if (e.dataTransfer.files.length) sendFiles(e.dataTransfer.files); });
  addEventListener('paste', e => {
    if (!conn || document.activeElement === $('noteIn')) return;
    const files = [...e.clipboardData.files]; if (files.length) { sendFiles(files); return; }
    const t = e.clipboardData.getData('text'); if (t) { queue.push({ text: t }); addText('out', t); pump(); }
  });
  $('joinForm').addEventListener('submit', e => { e.preventDefault(); join($('joinIn').value); });
  $('copyLink').addEventListener('click', async () => { try { await navigator.clipboard.writeText(roomUrl(code)); toast('Link copied'); } catch { toast(roomUrl(code)); } });
  $('shareLink').addEventListener('click', async () => {
    if (navigator.share) { try { await navigator.share({ title: 'Beam', text: 'Open this to link our devices', url: roomUrl(code) }); } catch {} }
    else { try { await navigator.clipboard.writeText(roomUrl(code)); toast('Link copied. Paste it on your other device.'); } catch { toast(roomUrl(code)); } }
  });
  if (!navigator.share) $('shareLink').classList.add('hidden');

  /* ---------- the sky and the beam ---------- */
  const fx = (() => {
    const cv = $('sky'), g = cv.getContext('2d'); let W, H, dpr, stars = [], parts = [], A = null, B = null;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function size() {
      dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = Array.from({ length: Math.round(W * H / 5000) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.3 + .2, p: Math.random() * 6.28 }));
      layout();
    }
    function layout() {
      const a = $('glyphMe').getBoundingClientRect(), b = $('glyphThem').getBoundingClientRect();
      A = a.width ? { x: a.left + a.width / 2, y: a.top + a.height / 2 + scrollY } : null;
      B = b.width ? { x: b.left + b.width / 2, y: b.top + b.height / 2 + scrollY } : null;
    }
    let budget = 0;
    function flow(dir, bytes) { budget += bytes / 40000; while (budget > 1 && parts.length < 600) { budget--; parts.push({ t: 0, dir, v: .008 + Math.random() * .012, o: (Math.random() - .5) * 26, s: Math.random() * 2 + 1 }); } }
    function frame(ts) {
      g.clearRect(0, 0, W, H);
      for (const s of stars) { g.globalAlpha = calm ? .4 : .25 + .35 * Math.sin(ts / 1400 + s.p) ** 2; g.fillStyle = '#cfd6ff'; g.fillRect(s.x, s.y, s.r, s.r); }
      g.globalAlpha = 1;
      if (A && B && !$('linked').classList.contains('hidden')) {
        const ax = A.x, ay = A.y - scrollY, bx = B.x, by = B.y - scrollY;
        const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
        const grad = g.createLinearGradient(ax, ay, bx, by); grad.addColorStop(0, 'rgba(255,184,107,.55)'); grad.addColorStop(1, 'rgba(121,227,255,.55)');
        const live = !!conn;
        g.strokeStyle = grad; g.lineWidth = live ? (calm ? 2 : 2 + Math.sin(ts / 500)) : 1; g.setLineDash(live ? [] : [6, 8]);
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.setLineDash([]);
        if (live) { g.lineWidth = 14; g.strokeStyle = 'rgba(180,170,255,.05)'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); }
        g.globalCompositeOperation = 'lighter';
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i]; p.t += p.v; if (p.t >= 1) { parts.splice(i, 1); continue; }
          const t = p.dir > 0 ? p.t : 1 - p.t, wob = Math.sin(p.t * Math.PI) * p.o;
          const x = ax + dx * t + nx * wob, y = ay + dy * t + ny * wob;
          g.fillStyle = p.dir > 0 ? `rgba(255,${180 + 60 * t | 0},${120 + 130 * t | 0},.9)` : `rgba(${130 + 120 * (1 - t) | 0},220,255,.9)`;
          g.beginPath(); g.arc(x, y, p.s, 0, 6.29); g.fill();
        }
        g.globalCompositeOperation = 'source-over';
      }
      requestAnimationFrame(frame);
    }
    addEventListener('resize', size); addEventListener('scroll', layout, { passive: true });
    size(); requestAnimationFrame(frame);
    return { flow: calm ? () => {} : flow, layout };
  })();

  /* ---------- start ---------- */
  function boot() {
    if (!window.Peer || !window.qrcode) { setPair('Could not load. Refresh the page.', true); return; }
    const h = cleanCode(location.hash.slice(1));
    if (h) { $('joinIn').value = h; join(h); } else host();
  }
  addEventListener('hashchange', () => { const h = cleanCode(location.hash.slice(1)); if (h && h !== code) join(h); });
  boot();
})();
