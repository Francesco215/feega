import { execFileSync } from 'node:child_process';
import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { releaseVersionOf } from './release-version.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const INSPECT_DIST = here('../inspect/dist/');
const HOME_ASSETS = [
  ['../packages/desktop-ui/tokens.css', 'tokens.css'],
  ['../desktop/src/renderer/fonts.css', 'fonts.css'],
  ['../desktop/src/renderer/fonts', 'fonts'],
  ['../desktop/src/renderer/style.css', 'style.css'],
  ['../inspect/src/webview/tab-bar.css', 'tab-bar.css'],
  ['../packages/home-ui/web.css', 'web.css']
];
const readJson = async (path) => JSON.parse(await readFile(here(path), 'utf8'));
const { version: repoVersion } = await readJson('../inspect/package.json');
const version = process.argv.includes('--release-version') ? await releaseVersionOf({ fallback: repoVersion }) : repoVersion;
const { private: _, scripts: __, ...manifest } = await readJson('package.json');

execFileSync(process.execPath, [here('../inspect/build.mjs')], { stdio: 'inherit' });

await rm(here('dist'), { recursive: true, force: true });
await build({
  entryPoints: [here('src/cli.ts')],
  outfile: here('dist/cli.cjs'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  external: ['bufferutil', 'utf-8-validate'],
  define: { FEEGA_VERSION: JSON.stringify(version) },
  banner: { js: '#!/usr/bin/env node' }
});
await cp(`${INSPECT_DIST}webview`, here('dist/webview'), { recursive: true });
await build({ entryPoints: [here('../packages/home-ui/src/web.ts')], outfile: here('dist/webview/home/home.js'), bundle: true, platform: 'browser', format: 'iife', target: 'chrome111' });
for (const [from, to] of HOME_ASSETS) {
  await cp(here(from), here(`dist/webview/home/${to}`), { recursive: true });
}
await cp(`${INSPECT_DIST}launcher`, here('dist/launcher'), { recursive: true });
await cp(`${INSPECT_DIST}library.json`, here('dist/library.json'));
await cp(`${INSPECT_DIST}changelog.json`, here('dist/changelog.json'));
await writeFile(here('dist/package.json'), `${JSON.stringify({ ...manifest, version, bin: { feega: 'cli.cjs' }, files: undefined }, null, 2)}\n`);
await cp(here('README.md'), here('dist/README.md'));
