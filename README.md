# dev270303.github.io

My personal portfolio website. The page is written as a query plan: the hero runs
`EXPLAIN ANALYZE` on me (with this page's real load timings), and each project is a
case file traced from the symptom to the fix, with a before/after diagram.

Hand-written HTML, CSS and JavaScript, no libraries on the page. The only built file is
`js/gpu.js`, the WebGPU hero.

## Files

| File | What's in it |
|---|---|
| `index.html` | All page text: hero, case files, journey, skills, contact, and the contact dock |
| `css/site.css` | Layout and type; colours live in `:root` at the top |
| `js/site.js` | Diagrams (`DIA`), command menu (`CMDS`, opens with Ctrl+K or /), load timings, the WebGPU loader |
| `js/gpu.js` | Built from `tools/gpu`; don't edit by hand |
| `tools/gpu/` | The WebGPU hero: `hero.wgsl` (shader), `hero.js` (vgpu setup), `build.mjs`, `render-check.mjs` |

## Speed

Nothing blocks the first paint except `css/site.css`: the script is deferred, fonts load
without blocking, and nothing is hidden waiting for JavaScript. The WebGPU hero (about
50 KB gzipped) is fetched only after the page has loaded and the browser is idle, and only
if the browser has WebGPU. Without it, the hero keeps its CSS background. Motion is
always on, whatever the visitor's system setting (to change that, edit `reduce` in `js/site.js`).

## Common edits

- **Change a case file:** edit its `<article class="case">` in `index.html`, and its diagram steps in `DIA` in `js/site.js` (`✕` marks the defect step, `✓` the fixed one).
- **Add a journey entry:** copy an `<li class="gl-c">` in `index.html`.
- **Add a skill:** add an `<li>` to a group in `#ix`, with links to the cases that use it.

## Change the WebGPU hero

```
cd tools/gpu
npm install
node render-check.mjs .   # renders the shader headless to PNGs, to check it compiles and looks right
npm run build             # writes js/gpu.js
```

## Preview locally

```
python -m http.server 8000
```

Then open http://localhost:8000.
