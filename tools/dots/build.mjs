// Bundles src/site.js into ../../js/site.js. Run with: npm run build
import { build } from 'esbuild';

await build({ entryPoints: ['src/site.js'], outfile: '../../js/site.js', bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'none', logLevel: 'info' });
