// Headless check of hero.wgsl (vgpu's static-render workflow): renders frames to PNG.
//   node render-check.mjs <outdir>
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { init, effect, target } from 'vgpu/node';
import { prepareShader } from '@vgpu/wgsl/prepare';

const out = process.argv[2] || '.';
const W = 1280, H = 720;
const gpu = await init();
const fx = effect(gpu, prepareShader(readFileSync(new URL('./hero.wgsl', import.meta.url), 'utf8')), {
  set: { params: { a: [0, 0, 14, 0], b: [W, H, -999, -999] } },
});
const tgt = target(gpu, { size: [W, H] });
for (const [name, t, k, px, py] of [['t2', 2.0, 0, -999, -999], ['t4-pointer', 4.2, 1, 900, 260], ['t7', 7.0, 0, -999, -999]]) {
  fx.set({ params: { a: [t, 0, 14, k], b: [W, H, px, py] } });
  fx.draw(tgt);
  const px_ = await tgt.color.read({ mipLevel: 0, region: 'all' });
  const png = new PNG({ width: W, height: H }); png.data.set(px_);
  writeFileSync(`${out}/hero-${name}.png`, PNG.sync.write(png));
  let max = 0; for (let i = 0; i < px_.length; i += 4) max = Math.max(max, px_[i + 1]);
  console.log(name, 'max green', max);
}
gpu.dispose();
