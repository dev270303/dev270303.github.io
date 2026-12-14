# dev270303.github.io

My portfolio: https://dev270303.github.io

I'm drawn in 90,000 dots of light. As you scroll, the same dots turn into everything I've built, then back into me. The words are written by dots too. My projects are along the way, best first.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | All the words and links. Edit text here. |
| `css/site.css` | Layout, type, and a plain colour per section for when the dots can't run |
| `img/me-1.webp`, `img/me-2.webp` | My two photos, cut out. The left half is the photo and the right half is its depth. |
| `tools/dots/src/story.js` | What the dots become, in what order, and how each change moves |
| `tools/dots/src/shapes.js` | The shapes: me, the cap, the crowd, the tickets, the stadium and the rest |
| `tools/dots/src/engine.js` | Draws the dots (plain WebGL2) |
| `tools/dots/src/site.js` | Connects scrolling, the pointer and the buttons to the dots |
| `js/site.js` | Built file. Don't edit it by hand. |

The other folders (`query-theatre`, `drive-sweep`, `beam`, `pocket-universe`) are projects of their own.

## Change something

Text, links and CSS need no build. After changing anything in `tools/dots/src`:

```sh
cd tools/dots
npm install
npm run build
```

To see it locally, serve the repository folder, for example with `npx serve`, and open the address it prints. Opening `index.html` as a file won't load the dots.

## When the dots can't run

Without WebGL2 or JavaScript, every section keeps its own colour and all the content. Add `?flat` to the address to see that version. With "reduce motion" turned on, the dots still gather as you scroll but don't spin or drift, and a button brings the full motion back. Phones get 45,000 dots, and slower devices get a lower resolution automatically.
