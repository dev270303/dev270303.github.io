// Headless check of the particle engine's shaders (vgpu's static-render workflow):
// runs the simulation toward a test shape and writes PNGs of what the draw pass renders.
//   node render-check.mjs <outdir>
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { init, compute, draw, storage, target, frame } from 'vgpu/node';
import { prepareShader } from '@vgpu/wgsl/prepare';

const out = process.argv[2] || '.';
const W = 960, H = 540, N = 12000;
const src = (f) => prepareShader(readFileSync(new URL('./' + f, import.meta.url), 'utf8'));
const gpu = await init();
const pv = storage(gpu, N * 16), col = storage(gpu, N * 16), goal = storage(gpu, N * 16, 'read');
const p0 = new Float32Array(N * 4), c0 = new Float32Array(N * 4), g = new Float32Array(N * 4);
for (let i = 0; i < N; i++) {
  p0[i * 4] = Math.random() * W; p0[i * 4 + 1] = Math.random() * H; c0.fill(0.5, i * 4, i * 4 + 3);
  // test shape: a teal ring and a red bar; the rest rest in the background
  if (i < 5000) { const a = i / 5000 * Math.PI * 2; g.set([480 + Math.cos(a) * 180, 270 + Math.sin(a) * 180, 1, 1], i * 4); }
  else if (i < 7000) { g.set([330 + Math.random() * 300, 260 + Math.random() * 20, 2, 1], i * 4); }
  else g.set([Math.random() * W, Math.random() * H, 5, 0], i * 4);
}
pv.write(p0); col.write(c0); goal.write(g);
let t = 0;
const params = (dt) => ({ a: [t, dt, 700, 200], b: [W, H, 1, 0], c: [N, 1, 480, 270] });
const sim = compute(gpu, src('sim.wgsl'), { set: { params: params(1 / 60), pv, col, goal } });
const dots = draw(gpu, { shader: src('dots.wgsl'), instances: N, vertices: 6, blend: 'additive', set: { params: params(1 / 60), pv, col } });
const tgt = target(gpu, { size: [W, H], clearColor: [0.039, 0.047, 0.063, 1] });
for (let step = 1; step <= 150; step++) {
  t += 1 / 60;
  sim.set({ params: params(1 / 60) }); dots.set({ params: params(1 / 60) });
  frame(gpu, (f) => { f.computePass((pass) => pass.dispatch(sim, Math.ceil(N / 64))); f.pass(tgt, dots); });
  if (step === 8 || step === 150) {
    const px = await tgt.color.read({ mipLevel: 0, region: 'all' });
    const png = new PNG({ width: W, height: H }); png.data.set(px);
    writeFileSync(`${out}/swarm-${step}.png`, PNG.sync.write(png));
    let lit = 0; for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 150) lit++;
    console.log('step', step, 'lit pixels', lit);
  }
}
gpu.dispose();
