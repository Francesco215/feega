import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { redirect } from './redirect-rules';

const ROOT = resolve(import.meta.dirname, '../../..');
const PAGES = join(ROOT, '.svelte-kit/output/prerendered/pages');
const STATIC = join(ROOT, 'static');
const BUILT = existsSync(PAGES);

const HREF = /<a\b[^>]*\shref="(\/[^"]*)"/g;
const NOT_A_PAGE = /^\/(_app|cdn-cgi)\b/;

const htmlFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? htmlFiles(join(dir, e.name)) : e.name.endsWith('.html') ? [join(dir, e.name)] : []));

const pathOf = (href: string): string => href.split(/[?#]/)[0];

const exists = (path: string): boolean => {
  const target = path === '/' ? 'index' : path.slice(1);
  return [join(PAGES, `${target}.html`), join(PAGES, target), join(STATIC, target)].some(existsSync);
};

function linksOf(): Map<string, string[]> {
  const found = new Map<string, string[]>();

  for (const file of htmlFiles(PAGES)) {
    for (const [, href] of readFileSync(file, 'utf8').matchAll(HREF)) {
      const path = pathOf(href);
      if (NOT_A_PAGE.test(path)) {
        continue;
      }
      found.set(path, [...(found.get(path) ?? []), file.replace(PAGES, '')]);
    }
  }

  return found;
}

describe.skipIf(!BUILT)('internal links of the built site', () => {
  const links = BUILT ? linksOf() : new Map<string, string[]>();

  it('are found in every kind of page', () => {
    expect(links.size).toBeGreaterThan(100);
  });

  it('none points at a redirect', () => {
    const redirecting = [...links.keys()].filter((p) => redirect(p) || (p !== '/' && p.endsWith('/')));
    expect(redirecting).toEqual([]);
  });

  it('none points at a page that does not exist', () => {
    const missing = [...links.keys()].filter((p) => !exists(p));
    expect(missing).toEqual([]);
  });
});
