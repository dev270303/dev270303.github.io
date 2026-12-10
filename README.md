# dev270303.github.io

My personal portfolio website. The whole page is one screen made of thousands of glowing
rows of data. A visitor asks a question (a chip, or anything typed into the ask box) and
the rows fly together to form the answer: my name, the 45L+ people the scheme serves, the
bug fix as a before/after, a chart with its SQL, and so on. A card beside it tells the
story in words. The cursor or a finger pushes rows aside, and a tap sends a ripple. Left
alone, the page tours through every answer by itself.

Hand-written HTML, CSS and JavaScript, no libraries on the page. The only built file is
`js/gpu.js`, the WebGPU particle engine.

## Files

| File | What's in it |
|---|---|
| `index.html` | All the words: one `<article class="card" data-scene="…">` per answer, the header, the contact dock |
| `css/site.css` | Layout and type; colours live in `:root` at the top |
| `js/site.js` | Questions (`QS`), the shape each answer draws (`SCENES`), the tour, the ask box, and a 2D-canvas engine for browsers without WebGPU |
| `js/gpu.js` | Built from `tools/gpu`; don't edit by hand |
| `tools/gpu/` | The WebGPU engine: `sim.wgsl` (physics), `dots.wgsl` (drawing), `swarm.js` (vgpu setup), `build.mjs`, `render-check.mjs` |

## How an answer is formed

Each scene in `SCENES` draws its shape once, with ordinary canvas calls, onto a hidden
canvas. Its pixels become targets, each coloured row picks the nearest palette colour,
and rows are paired with targets left to right so they sweep across instead of
criss-crossing. Rows without a target drift in the background. A scene with two drawing
functions shows the first (the problem, in red) and switches to the second (the fix, in
teal) after about two seconds.

## Speed

Nothing blocks the first paint except `css/site.css`: the script is deferred and fonts
load without blocking. The engine picks its size from the screen: 9,000 to 26,000 rows on
WebGPU (about 55 KB gzipped, loaded only if the browser has WebGPU), or 1,600 to 3,600 on
a 2D canvas. Both run at 60 fps on a laptop. Animation pauses while the tab is hidden.

## Common edits

- **Change an answer's words:** edit its `<article class="card">` in `index.html`.
- **Change an answer's shape:** edit its function in `SCENES` in `js/site.js`. Use the colours in `C`; any other colour is matched to the nearest of them.
- **Add a question:** add a card in `index.html`, a line in `QS` (scene, chip label, words that lead to it), and a drawing in `SCENES`.
- **Test the fallback:** open the page with `?engine=canvas`.

## Change the WebGPU engine

```
cd tools/gpu
npm install
node render-check.mjs .   # runs the engine headless and writes PNGs, to check the shaders compile and look right
npm run build             # writes js/gpu.js
```

## Preview locally

```
python -m http.server 8000
```

Then open http://localhost:8000.
