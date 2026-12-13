// Ties the page to the dots: scroll position becomes a place in the story.
// Without WebGL2 everything still reads, over a plain colour per section.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { createStory } from './story.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, canvas = $('#dots'), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const scenes = $$('.scene'), last = scenes.length - 1, range = $('#story-range'), now = $('#now');
let story = null, marks = [], current = -1, place = 0, held = null; // held = where the reader was when a resize began

/* ---------- scroll position <-> place in the story ---------- */
const HOLD = 0.1; // how far the story moves on while a section stands still
function measure() {
  const vh = innerHeight;
  scenes.forEach((s) => { const inner = $('.in', s); inner.style.setProperty('--stick', Math.min(0, vh - inner.offsetHeight) + 'px'); });
  marks = [];
  scenes.forEach((s, i) => { const top = s.offsetTop, hold = Math.max(0, s.offsetHeight - vh); marks.push([i ? top : 0, i ? i - HOLD : 0], [top + hold, i === last ? i : i + HOLD]); });
}
const along = (v, a, b) => {
  if (v <= marks[0][a]) return marks[0][b];
  for (let i = 1; i < marks.length; i++) { const p = marks[i - 1], q = marks[i]; if (v <= q[a]) return p[b] + (q[b] - p[b]) * (v - p[a]) / (q[a] - p[a] || 1); }
  return marks.at(-1)[b];
};
const placeAt = (y) => along(y, 0, 1), scrollFor = (t) => along(t, 1, 0);
const standY = (i) => (i ? scenes[i].offsetTop + Math.min(40, scenes[i].offsetHeight - innerHeight) : 0);

function update() {
  const t = held ?? placeAt(scrollY), i = Math.round(t); place = t;
  story?.go(t); range.value = Math.round(t * 100); range.style.setProperty('--at', t / last);
  if (i === current) return;
  current = i; now.textContent = scenes[i].dataset.label; range.setAttribute('aria-valuetext', scenes[i].dataset.label);
}
range.addEventListener('input', () => scrollTo({ top: scrollFor(range.value / 100), behavior: 'instant' }));
range.addEventListener('keydown', (e) => { // arrow keys go section by section
  const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!step) return;
  e.preventDefault(); scrollTo({ top: standY(Math.min(last, Math.max(0, current + step))) });
});

/* ---------- where the page shows each picture, in the dots' own units ---------- */
const groups = scenes.map((s, i) => ({ i, pics: $$('.pic', s) })).filter((g) => g.pics.length);
function pics(n) {
  const { i, pics: list } = groups[n], vw = canvas.clientWidth, vh = canvas.clientHeight, inner = $('.in', scenes[i]), stick = Math.min(0, innerHeight - inner.offsetHeight);
  const title = $('.big', scenes[i]); let head = stick; for (let e = title; e && e !== inner; e = e.offsetParent) head += e.offsetTop;
  return list.map((el) => {
    let x = 0, y = stick; for (let e = el; e && e !== inner; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    const w = el.offsetWidth, h = el.offsetHeight, img = $('img', el);
    return { above: (head - 60) / (vh / 2), src: img.getAttribute('src'), round: parseFloat(getComputedStyle(el).borderTopLeftRadius) / (vh / 2), rect: [(x + w / 2 - vw / 2) / (vh / 2), (vh / 2 - y - h / 2) / (vh / 2), w / (vh / 2), h / (vh / 2)] };
  });
}

/* ---------- words: thin narrow letters swell into wide heavy ones as they arrive ---------- */
const thin = { '--w': 62, '--g': 250 }, full = { '--w': 118, '--g': 800 };
let motion = null;
function choreograph() {
  motion?.revert();
  motion = gsap.context(() => scenes.forEach((s, i) => {
    const title = $('.big', s), split = SplitText.create(title, { type: 'lines,words', linesClass: 'line', aria: 'auto' }), rest = [...title.parentElement.children].filter((e) => e !== title && !e.matches('.pic, .row')), items = $$('.row li > :not(.pic)', s);
    const late = s.matches('.project, .shelf'); // let the picture form before its name arrives
    if (i) {
      const tl = gsap.timeline({ scrollTrigger: { trigger: s, start: late ? 'top 20%' : 'top 48%', end: late ? 'top -24%' : 'top -12%', scrub: 0.6 } });
      if (s.matches('.seat')) tl.from(title.parentElement, { '--pool': 0, duration: 1, ease: 'none' }, 0);
      tl.fromTo(split.words, { ...thin, opacity: 0, yPercent: 60 }, { ...full, opacity: 1, yPercent: 0, stagger: 0.12, duration: 1, ease: 'power3.out' }, 0);
      if (rest.length) tl.from(rest, { y: 40, opacity: 0, stagger: 0.14, duration: 0.8, ease: 'power2.out' }, 0.5);
      if (items.length) tl.from(items, { y: 30, opacity: 0, stagger: 0.04, duration: 0.7, ease: 'power2.out' }, 0.5);
    } else if (scrollY < 40) {
      gsap.fromTo(split.words, { ...thin, opacity: 0, yPercent: 40 }, { ...full, opacity: 1, yPercent: 0, stagger: 0.16, duration: 1.8, ease: 'expo.out', delay: 0.5 });
      gsap.from(rest, { y: 30, opacity: 0, stagger: 0.15, duration: 1.2, ease: 'power3.out', delay: 1.5 });
    }
    if (i < last) gsap.fromTo($('.in', s), { opacity: 1 }, { opacity: 0, ease: 'power1.in', immediateRender: false, scrollTrigger: { trigger: s, start: 'bottom bottom', end: 'bottom 66%', scrub: true } });
  }));
}

/* ---------- controls ---------- */
let byKeyboard = false; // tabbing into a section goes there first, so the focused link is never hidden
addEventListener('keydown', (e) => { if (e.key === 'Tab') byKeyboard = true; }, true);
addEventListener('pointerdown', (e) => { byKeyboard = false; story?.burst(e.clientX, e.clientY); }, true);
$('#main').addEventListener('focusin', (e) => {
  const i = scenes.indexOf(e.target.closest('.scene')), s = scenes[i]; if (!byKeyboard || i < 0) return;
  if (scrollY < s.offsetTop - 4 || scrollY > s.offsetTop + Math.max(40, s.offsetHeight - innerHeight)) scrollTo({ top: standY(i), behavior: 'instant' });
});
$('#wave').addEventListener('click', () => story?.wave());
addEventListener('pointermove', (e) => story?.point(e.clientX, e.clientY), { passive: true });
addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') story?.unpoint(); }); addEventListener('pointercancel', () => story?.unpoint());
root.addEventListener('pointerleave', () => story?.unpoint());
if (matchMedia('(hover: hover)').matches) $$('.pic').forEach((el) => { // the pointer melts a hole in a picture, back into dots
  const img = $('img', el), hole = { r: 0 }, grow = gsap.quickTo(hole, 'r', { duration: 0.5, onUpdate: () => img.style.setProperty('--hole', hole.r + 'px') });
  el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); img.style.setProperty('--hx', e.clientX - r.left + 'px'); img.style.setProperty('--hy', e.clientY - r.top + 'px'); grow(Math.min(150, r.width * 0.3)); });
  el.addEventListener('pointerleave', () => grow(0));
});

const copy = $('#copy');
if (navigator.clipboard) {
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('.mail a').textContent); copy.textContent = 'Copied'; $('#said').textContent = 'Email address copied'; } catch { copy.textContent = 'Copy failed'; }
    setTimeout(() => { copy.textContent = 'Copy'; $('#said').textContent = ''; }, 2000);
  });
}

/* ---------- start ---------- */
function plain() { story = null; root.classList.remove('lit'); ScrollTrigger.refresh(); } // carry on without the dots
canvas.addEventListener('webglcontextlost', plain);
$('#dial').hidden = false;
addEventListener('scroll', update, { passive: true });
ScrollTrigger.addEventListener('refreshInit', measure); ScrollTrigger.addEventListener('refresh', update);
(async () => {
  await Promise.race([document.fonts.load('800 40px Archivo'), new Promise((r) => setTimeout(r, 2500))]);
  measure(); if (!reduced) choreograph(); update();
  if (/[?&]flat/.test(location.search)) return; // ?flat shows the page without the dots
  try {
    const side = innerWidth < 800 || (navigator.deviceMemory || 8) <= 4 ? 212 : 300; // 44,944 or 90,000 dots
    let shown = -1;
    story = createStory(canvas, { side, reduced, pics, onFrame(t, crisp, at) {
      const v = Math.round(crisp * 100) / 100; if (at !== shown && shown >= 0) scenes[shown]?.style.setProperty('--crisp', 0);
      if (Number.isInteger(at)) { scenes[at].style.setProperty('--crisp', v); shown = at; }
    } });
    const round = side === 300 ? 90000 : 45000; $$('[data-dots]').forEach((e) => { e.textContent = round.toLocaleString('en-IN'); }); $$('[data-per]').forEach((e) => { e.textContent = 4500000 / round; });
    root.classList.add('lit'); measure(); ScrollTrigger.refresh(); window.story = story;
    let w = innerWidth, h = innerHeight, wait;
    addEventListener('resize', () => { if (!story) return; held ??= place; story.resize(); clearTimeout(wait); wait = setTimeout(() => { const t = held; if (innerWidth === w && Math.abs(innerHeight - h) < 120) { held = null; return; } w = innerWidth; h = innerHeight; measure(); if (!reduced) choreograph(); ScrollTrigger.refresh(); scrollTo({ top: scrollFor(t), behavior: 'instant' }); held = null; update(); story.relayout(); }, 250); });
    await story.start(placeAt(scrollY));
  } catch (e) { plain(); console.info('Showing the page without the dots:', e.message); }
})();
