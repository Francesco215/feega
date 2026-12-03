import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';

const ROOT = resolve(import.meta.dirname, '..');
const DIST = resolve(ROOT, 'dist');
const { redirects } = JSON.parse(readFileSync(resolve(ROOT, 'vercel.json'), 'utf8'));
const SITE = 'https://docs.feega.app';

const pattern = (source) =>
  new RegExp(
    '^' +
      source
        .replace(/:(\w+)\*/g, '(?<$1>.*)')
        .replace(/:(\w+)\(([^)]+)\)/g, '(?<$1>$2)')
        .replace(/:(\w+)(?!\()/g, '(?<$1>[^/]+)') +
      '$'
  );

const htmlFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? htmlFiles(resolve(dir, e.name)) : e.name.endsWith('.html') ? [resolve(dir, e.name)] : []));

const targets = (html) =>
  [...html.matchAll(/<a\b[^>]*\shref="([^"]+)"/g)]
    .map((m) => m[1].replace(SITE, ''))
    .filter((href) => href.startsWith('/') && !href.startsWith('//'))
    .map((href) => href.split(/[?#]/)[0])
    .filter((href) => href && !href.startsWith('/_astro'));

test('no internal link of the built docs points at a redirect', () => {
  const hits = new Set();
  for (const file of htmlFiles(DIST)) {
    for (const target of targets(readFileSync(file, 'utf8'))) {
      if (redirects.some((r) => pattern(r.source).test(target))) {
        hits.add(target);
      }
    }
  }
  assert.deepEqual([...hits], []);
});

test('no internal link of the built docs lacks the trailing slash that would redirect it', () => {
  const hits = new Set();
  for (const file of htmlFiles(DIST)) {
    for (const target of targets(readFileSync(file, 'utf8'))) {
      const isFile = /\.[a-z0-9]+$/i.test(target);
      if (!isFile && !target.endsWith('/') && existsSync(resolve(DIST, `.${target}`, 'index.html'))) {
        hits.add(target);
      }
    }
  }
  assert.deepEqual([...hits], []);
});
