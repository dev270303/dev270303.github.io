# Pocket Universe

**Live:** https://dev270303.github.io/pocket-universe/

A galaxy sandbox: 262,144 stars simulated on the GPU with WebGPU compute shaders, drawn with additive blending into an HDR trail buffer. Press and hold anywhere to pull, push or swirl the stars; turn on "Leave a star" to keep the gravity well where you let go.

Built with [vgpu](https://www.npmjs.com/package/vgpu). Shaders are in `src/*.wgsl` and are prepared at build time, so the browser never loads a WGSL parser. Browsers without WebGPU get a lighter Canvas 2D version.

```sh
npm install
npm run build   # writes src/shaders.gen.js and app.js
```

Add `?n=65536` to the URL to change the star count, or `?cpu` to force the Canvas version.
