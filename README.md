# dev270303.github.io

My personal portfolio website. Hand-written HTML, CSS and JavaScript with GSAP. No build step: edit a file, push, and GitHub Pages serves it.

## Files

| File | What's in it |
|---|---|
| `index.html` | All page text: hero, about, journey, index, education, contact |
| `js/site.js` | Project data (`PROJECTS`), skills (`SKILLS`), and all motion |
| `css/site.css` | Layout and type; colours live in `:root` at the top |
| `img/` | Project screenshots and architecture diagrams |

## Common edits

- **Add or change a project:** edit the `PROJECTS` array in `js/site.js`. The work table and the record view are generated from it.
- **Add a skill:** add `['Name', 'category', ['projectId']]` to `SKILLS`.
- **Add a journey stage:** copy an `<li class="jr-card">` in `index.html`. The lanes and activity log build themselves from `data-status` and `data-when`.

## Motion

Visitors with "reduce motion" turned on get a still page by default. The `motion: on/off` switch (bottom right) overrides that and remembers the choice. Adding `?motion=on` or `?motion=off` to the URL does the same.

## Preview locally

```
python -m http.server 8000
```

Then open http://localhost:8000.
