import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

await build({ bundle: true, platform: 'browser', format: 'esm', target: 'chrome120', entryPoints: [here('ui/shell.ts')], outfile: here('public/shell.js') });
