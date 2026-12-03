import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = import.meta.dirname;
const BUILD_DATE = new Date();
const SOURCES = [
  { route: '/posts/', dir: 'src/content/posts' },
  { route: '/use-cases/', dir: 'src/content/usecases' }
];
const TAG_ROUTE = '/tags/';
const EXTENSIONS = ['.mdx', '.md'];
const FRONTMATTER = /^---\n([\s\S]*?)\n---/;
const DATE_FIELDS = ['updated', 'date'];
const ARCHIVED_FLAG = /^archived: true$/m;

function sourceOf(pathname) {
  const entry = SOURCES.find(({ route }) => pathname.startsWith(route));
  if (!entry) {
    return undefined;
  }

  const slug = pathname.slice(entry.route.length, -1);
  return EXTENSIONS.map((ext) => resolve(ROOT, entry.dir, slug + ext)).find(existsSync);
}

function frontmatter(file) {
  return FRONTMATTER.exec(readFileSync(file, 'utf8'))?.[1] ?? '';
}

function frontmatterDate(file) {
  const block = frontmatter(file);

  for (const field of DATE_FIELDS) {
    const value = block.match(new RegExp(`^${field}: (.+)$`, 'm'))?.[1];
    if (value) {
      return new Date(value.trim());
    }
  }

  return undefined;
}

function tagsOf(file) {
  const list = frontmatter(file).match(/^tags: \[(.*)\]$/m)?.[1] ?? '';
  return list.split(',').map((tag) => tag.trim());
}

function entries() {
  return SOURCES.flatMap(({ dir }) =>
    readdirSync(resolve(ROOT, dir)).map((name) => resolve(ROOT, dir, name))
  ).filter((file) => !ARCHIVED_FLAG.test(readFileSync(file, 'utf8')));
}

function newest(files) {
  const dates = files.map(frontmatterDate).filter(Boolean);
  return dates.length ? new Date(Math.max(...dates)) : undefined;
}

function listingDate(pathname) {
  if (!pathname.startsWith(TAG_ROUTE) || pathname === TAG_ROUTE) {
    return newest(entries());
  }

  const tag = pathname.slice(TAG_ROUTE.length, -1);
  return newest(entries().filter((file) => tagsOf(file).includes(tag)));
}

function lastmodOf(url) {
  const { pathname } = new URL(url);
  const file = sourceOf(pathname);
  const date = file ? frontmatterDate(file) : listingDate(pathname);
  return date ?? BUILD_DATE;
}

export function withLastmod(item) {
  return { ...item, lastmod: lastmodOf(item.url) };
}
