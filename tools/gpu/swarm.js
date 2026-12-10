// The WebGPU particle engine, built with vgpu and bundled to js/gpu.js by build.mjs.
// js/site.js decides what the particles should form (goals) and passes pointer state;
// this file only simulates (compute pass) and draws (instanced render pass).
import { init, surface, compute, draw, storage, frameLoop, clock } from 'vgpu';
import simShader from './sim.wgsl';
import dotsShader from './dots.wgsl';

export async function createEngine(canvas, count, state) {
  const gpu = await init();
  const surf = surface(gpu, canvas, { dpr: [1, 2], clearColor: [0.039, 0.047, 0.063, 1] });
  const dpr = () => surf.size[0] / Math.max(1, canvas.clientWidth);

  const pv = storage(gpu, count * 16);
  const col = storage(gpu, count * 16);
  const goal = storage(gpu, count * 16, 'read');

  // start scattered across the screen, dim
  const w = canvas.clientWidth, h = canvas.clientHeight, r = dpr();
  const init0 = new Float32Array(count * 4), c0 = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    init0[i * 4] = Math.random() * w * r; init0[i * 4 + 1] = Math.random() * h * r;
    c0[i * 4] = c0[i * 4 + 1] = c0[i * 4 + 2] = 0.5;
  }
  pv.write(init0); col.write(c0); goal.write(init0);

  const params = () => ({
    a: [time.time, time.deltaTime, state.mx, state.my],
    b: [surf.size[0], surf.size[1], state.mon, state.burst],
    c: [count, dpr(), state.bx, state.by],
  });
  const time = clock(gpu);
  const sim = compute(gpu, simShader, { set: { params: params(), pv, col, goal } });
  const dots = draw(gpu, { shader: dotsShader, instances: count, vertices: 6, blend: 'additive', set: { params: params(), pv, col } });
  await sim.compile();
  const groups = Math.ceil(count / 64);

  const loop = frameLoop(gpu, (frame) => {
    if (!state.run) return;
    state.tick(time.deltaTime);
    const p = params();
    sim.set({ params: p });
    dots.set({ params: p });
    frame.computePass((pass) => pass.dispatch(sim, groups));
    frame.pass(surf, dots);
  });

  return {
    count,
    kind: 'webgpu',
    setGoals(g) { goal.write(g); },
    stop() { loop.stop(); gpu.dispose(); },
  };
}
