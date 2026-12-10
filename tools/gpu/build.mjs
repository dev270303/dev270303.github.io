// Builds js/gpu.js: the vgpu particle engine, with its shader prepared here at build time so the
// browser never downloads the WGSL parser.
//   cd tools/gpu && npm install && npm run build
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { prepareShader } from '@vgpu/wgsl/prepare';

const wgslPlugin = {
  name: 'wgsl-prepared',
  setup(b) {
    b.onLoad({ filter: /\.wgsl$/ }, (args) => ({
      contents: 'export default ' + JSON.stringify(prepareShader(readFileSync(args.path, 'utf8'))),
      loader: 'js',
    }));
  },
};

const r = await build({
  entryPoints: ['swarm.js'],
  outfile: '../../js/gpu.js',
  bundle: true,
  format: 'esm',
  minify: true,
  target: 'es2022',
  platform: 'browser',
  legalComments: 'none',
  metafile: true,
  plugins: [wgslPlugin],
});
const out = Object.entries(r.metafile.outputs)[0];
console.log(`wrote js/gpu.js ${(out[1].bytes / 1024).toFixed(1)} KB`);
