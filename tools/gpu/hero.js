// WebGPU hero, built with vgpu. Bundled to js/gpu.js by build.mjs; the page imports it
// only after first paint, and only when the browser has WebGPU.
import { init, surface, effect, frameLoop, clock } from 'vgpu';
import heroShader from './hero.wgsl';

export async function start(canvas, state) {
  const gpu = await init();
  const surf = surface(gpu, canvas, { dpr: [1, 1.5] });
  const dpr = () => surf.size[0] / Math.max(1, canvas.clientWidth);
  const fx = effect(gpu, heroShader, {
    set: { params: { a: [0, 0, 14, 0], b: [surf.size[0], surf.size[1], -999, -999] } },
  });
  surf.onResize(() => fx.set({ params: { b: [surf.size[0], surf.size[1], state.px * dpr(), state.py * dpr()] } }));

  const time = clock(gpu);
  let k = 0; // pointer strength, eased
  const loop = frameLoop(gpu, (frame) => {
    if (!state.run) return;
    const r = dpr();
    k += ((state.over ? 1 : 0) - k) * 0.08;
    fx.set({ params: {
      a: [state.still ? 4.2 : time.time, state.still ? 0 : state.scroll * r, Math.round(14 * r), k],
      b: [surf.size[0], surf.size[1], state.px * r, state.py * r],
    } });
    frame.pass(surf, fx);
  }, { fps: 60 });

  return () => { loop.stop(); fx.dispose(); gpu.dispose(); };
}
