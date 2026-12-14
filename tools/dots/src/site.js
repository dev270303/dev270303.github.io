// Ties the page to the dots: scroll position becomes a place in the story.
// Without WebGL2 everything still reads, over a plain colour per section.
import { createStory } from './story.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, canvas = $('#dots'), less = matchMedia('(prefers-reduced-motion: reduce)').matches, saved = { get full() { try { return localStorage.motion === 'full'; } catch { return false; } }, set full(v) { try { localStorage.motion = v ? 'full' : 'calm'; } catch {} } };
const scenes = $$('.scene'), last = scenes.length - 1, tabs = $$('.tabs a'), mark = $('.mark'), bar = $('.shelfbar'), chips = $$('a', bar), next = $('.next');
let story = null, marks = [], current = -1, place = 0, held = null, spans = {}; // held = where the reader was when a resize began

/* ---------- scroll position <-> place in the story ---------- */
const HOLD = 0.1; // how far the story moves on while a section stands still
function measure() {
  const vh = innerHeight;
  marks = [];
  scenes.forEach((s, i) => { const top = s.offsetTop, hold = Math.max(0, s.offsetHeight - vh); marks.push([i ? top : 0, i ? i - HOLD : 0], [top + hold, i === last ? i : i + HOLD]); });
  tabs.forEach((a) => { const mine = scenes.map((s, i) => (s.dataset.group === a.dataset.group ? i : -1)).filter((i) => i >= 0); spans[a.dataset.group] = { x: a.offsetLeft, w: a.offsetWidth, from: mine[0], to: mine.at(-1) }; });
  current = -1;
}
const along = (v, a, b) => {
  if (v <= marks[0][a]) return marks[0][b];
  for (let i = 1; i < marks.length; i++) { const p = marks[i - 1], q = marks[i]; if (v <= q[a]) return p[b] + (q[b] - p[b]) * (v - p[a]) / (q[a] - p[a] || 1); }
  return marks.at(-1)[b];
};
const placeAt = (y) => along(y, 0, 1), scrollFor = (t) => along(t, 1, 0);
const standY = (i) => (i ? scenes[i].offsetTop + (i === last ? 1 : 0.5) * Math.max(0, scenes[i].offsetHeight - innerHeight) : 0); // the middle of a section

function update() {
  const t = held ?? placeAt(scrollY), i = Math.round(t), group = scenes[i].dataset.group, s = spans[group]; place = t;
  story?.go(t);
  mark.style.setProperty('--done', s.to > s.from ? Math.min(1, Math.max(0.08, (t - s.from) / (s.to - s.from))) : 1); // how far through this section you are
  if (i === current) return;
  current = i; mark.style.setProperty('--x', s.x + 'px'); mark.style.setProperty('--w', s.w);
  tabs.forEach((a) => (a.dataset.group === group ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  // inside Projects, a list of them to jump between; everywhere else, one button to the next section
  const chip = chips.findLast((a) => scenes.indexOf($(a.hash)) <= i), inside = group === 'projects' && i > s.from;
  bar.classList.toggle('on', inside); chips.forEach((a) => (a === chip && inside ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  if (inside) bar.scrollTo({ left: chip.offsetLeft - (bar.clientWidth - chip.offsetWidth) / 2, behavior: 'instant' });
  const to = scenes[i + 1]; next.classList.toggle('on', !!to && !inside); if (to) { next.hash = to.id; next.textContent = 'Next: ' + (to.dataset.group === group ? to.dataset.label : tabs.find((a) => a.dataset.group === to.dataset.group).textContent); }
}

/* ---------- getting around ---------- */
function go(i, { push = true, focus = true } = {}) {
  clearTimeout(idle); scrollTo({ top: standY(i), behavior: story ? 'instant' : less ? 'instant' : 'smooth' }); update(); story?.leap(i);
  if (push) history.pushState(null, '', '#' + scenes[i].id); if (focus) scenes[i].focus({ preventScroll: true });
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'), i = a ? scenes.indexOf($(a.hash || '#top')) : -1; if (i < 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); go(i);
});
addEventListener('popstate', () => { const i = scenes.indexOf(document.getElementById(location.hash.slice(1) || 'top')); if (i >= 0) go(i, { push: false }); });

// when scrolling stops between two sections, carry on to the one you were heading for, so nothing is left half made
let idle = 0, lastY = 0, dir = 1, down = false;
function rest() {
  if (!story || held !== null || down) return;
  const n = Math.round(place), off = place - n; if (Math.abs(off) <= 0.055) { if ((location.hash || '#top') !== '#' + scenes[n].id) history.replaceState(null, '', '#' + scenes[n].id); return; } // the address follows, to share or reload
  const to = Math.min(last, Math.max(0, dir > 0 ? (off > 0 ? n + 1 : n) : off < 0 ? n - 1 : n)); scrollTo({ top: standY(to), behavior: 'instant' });
}
function scrolled() { if (scrollY !== lastY) dir = scrollY > lastY ? 1 : -1; lastY = scrollY; update(); clearTimeout(idle); idle = setTimeout(rest, 190); }
addEventListener('touchstart', () => { down = true; }, { passive: true });
for (const e of ['touchend', 'touchcancel']) addEventListener(e, () => { down = false; clearTimeout(idle); idle = setTimeout(rest, 190); });

/* ---------- where the page shows each picture, in the dots' own units ---------- */
const groups = scenes.map((s, i) => ({ i, pics: $$('.pic', s) })).filter((g) => g.pics.length);
function pics(n) {
  const { i, pics: list } = groups[n], vw = canvas.clientWidth, vh = canvas.clientHeight, inner = $('.in', scenes[i]);
  const title = $('.big', scenes[i]); let head = 0; for (let e = title; e && e !== inner; e = e.offsetParent) head += e.offsetTop;
  return list.map((el) => {
    let x = 0, y = 0; for (let e = el; e && e !== inner; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    const w = el.offsetWidth, h = el.offsetHeight, img = $('img', el);
    return { above: (head - 60) / (vh / 2), src: img.getAttribute('src'), round: parseFloat(getComputedStyle(el).borderTopLeftRadius) / (vh / 2), rect: [(x + w / 2 - vw / 2) / (vh / 2), (vh / 2 - y - h / 2) / (vh / 2), w / (vh / 2), h / (vh / 2)] };
  });
}

/* ---------- and each word and button, so dots can write them ---------- */
function words(i) {
  const inner = $('.in', scenes[i]), box = inner.getBoundingClientRect(), out = [];
  const put = (r, more) => { if (r.width > 1 && r.right > 0 && r.left < innerWidth) out.push({ x: r.left, y: r.top - box.top, w: r.width, h: r.height, ...more }); };
  $$('.btn', inner).forEach((b) => put(b.getBoundingClientRect(), { color: getComputedStyle(b).backgroundColor, size: 0 }));
  const walk = document.createTreeWalker(inner, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement; if (!n.data.trim() || el.closest('.vh, .pic, .still, [hidden]')) continue;
    const cs = getComputedStyle(el), size = parseFloat(cs.fontSize), style = { font: `${cs.fontWeight} ${size}px Archivo, sans-serif`, color: cs.color, size };
    for (const m of n.data.matchAll(/[^\s-]+-*|-+/g)) { range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length); const r = range.getClientRects(); if (r.length) put(r[0], { text: m[0], ...style }); }
  }
  return out;
}

/* ---------- controls ---------- */
let byKeyboard = false; // tabbing into a section goes there first, so the focused link is never hidden
addEventListener('keydown', (e) => { if (e.key === 'Tab') byKeyboard = true; }, true);
addEventListener('pointerdown', (e) => { byKeyboard = false; story?.burst(e.clientX, e.clientY); }, true);
$('#main').addEventListener('focusin', (e) => {
  const i = scenes.indexOf(e.target.closest('.scene')); if (byKeyboard && story && i >= 0 && Math.abs(place - i) > 0.03) go(i, { push: false, focus: false });
});
$('#wave').addEventListener('click', () => story?.wave());
addEventListener('pointermove', (e) => story?.point(e.clientX, e.clientY), { passive: true });
addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') story?.unpoint(); }); addEventListener('pointercancel', () => story?.unpoint());
root.addEventListener('pointerleave', () => story?.unpoint());
if (matchMedia('(hover: hover)').matches) $$('.pic').forEach((el) => { // the pointer melts a hole in a picture, back into dots
  const img = $('img', el);
  el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); img.style.setProperty('--hx', e.clientX - r.left + 'px'); img.style.setProperty('--hy', e.clientY - r.top + 'px'); img.style.setProperty('--hole', Math.min(150, r.width * 0.3) + 'px'); });
  el.addEventListener('pointerleave', () => img.style.setProperty('--hole', '0px'));
});

const copy = $('#copy');
if (navigator.clipboard) {
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('.mail a').textContent); copy.textContent = 'Copied'; $('#said').textContent = 'Email address copied'; } catch { copy.textContent = 'Copy failed'; }
    setTimeout(() => { copy.textContent = 'Copy'; $('#said').textContent = ''; }, 2000);
  });
}

const motion = $('#motion'); // for people whose device asks for less motion: calm by default, all of it if they want
function setMotion(full) { if (story) story.calm = !full; root.classList.toggle('calm', !full); motion.textContent = full ? 'Calm motion' : 'Full motion'; }
motion.addEventListener('click', () => { saved.full = !saved.full; setMotion(saved.full); });

/* ---------- start ---------- */
function plain() { story?.stop(); story = null; history.scrollRestoration = 'auto'; root.classList.remove('lit', 'wait'); motion.hidden = true; measure(); update(); } // carry on without the dots
canvas.addEventListener('webglcontextlost', plain);
addEventListener('scroll', scrolled, { passive: true });
// the dots need each section to fit one screen. On very short screens or with very large text, the page scrolls normally instead
const fits = () => $$('.in').every((e) => e.offsetHeight <= innerHeight + 2);
let cramped = false; // a phone turned sideways: when it is turned back, start again at the same section
addEventListener('resize', () => {
  if (!cramped) return;
  clearTimeout(idle); idle = setTimeout(() => {
    root.classList.add('lit'); const ok = fits(); root.classList.remove('lit'); if (!ok) return;
    history.replaceState(null, '', '#' + scenes[Math.max(0, current)].id); location.reload();
  }, 400);
});
(async () => {
  const font = document.fonts.load('800 40px Archivo').then(() => true, () => true);
  const inTime = await Promise.race([font, new Promise((r) => setTimeout(r, 2500))]);
  measure(); update();
  if (/[?&]flat/.test(location.search)) { root.classList.remove('wait'); return; } // ?flat shows the page without the dots
  try {
    const small = innerWidth < 800 || (navigator.deviceMemory || 8) <= 4, count = small ? 44944 : 90000, side = small ? 248 : 340;
    let shown = -1;
    story = createStory(canvas, { side, count, calm: less && !saved.full, pics, words, onFrame(crisp, at) {
      if (at !== shown && shown >= 0) { scenes[shown].style.setProperty('--crisp', 0); scenes[shown].classList.remove('on'); }
      if (Number.isInteger(at)) { scenes[at].style.setProperty('--crisp', Math.round(crisp * 100) / 100); scenes[at].classList.toggle('on', crisp > 0.5); shown = at; }
    } });
    const round = small ? 45000 : 90000; $$('[data-dots]').forEach((e) => { e.textContent = round.toLocaleString('en-IN'); }); $$('[data-per]').forEach((e) => { e.textContent = 4500000 / round; });
    if (less) { motion.hidden = false; setMotion(saved.full); }
    root.classList.add('lit'); history.scrollRestoration = 'manual'; if (!fits()) { cramped = true; throw new Error('not enough room'); } measure(); { const i = scenes.indexOf(document.getElementById(location.hash.slice(1))); if (i > 0) scrollTo({ top: standY(i), behavior: 'instant' }); } update(); window.story = story;
    const settle = () => { const t = held ?? place; if (!fits()) { held = null; cramped = true; plain(); scenes[Math.round(t)].scrollIntoView({ behavior: 'instant' }); return; } measure(); scrollTo({ top: scrollFor(t), behavior: 'instant' }); held = null; update(); return story?.relayout(); };
    let w = innerWidth, h = innerHeight, wait;
    addEventListener('resize', () => { if (!story) return; held ??= place; story.resize(); clearTimeout(wait); wait = setTimeout(() => { if (innerWidth === w && Math.abs(innerHeight - h) < 120) { held = null; return; } w = innerWidth; h = innerHeight; settle(); }, 250); });
    if (!inTime) font.then(settle); // a slow connection: write the words again in the real font
    $$('.pic img').forEach((i) => { i.loading = 'eager'; }); // the dots need them anyway
    await story.start(place); root.classList.remove('wait');
  } catch (e) { plain(); console.info('Showing the page without the dots:', e.message); }
})();
