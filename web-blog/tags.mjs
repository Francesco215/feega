import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const CONTENT_DIRS = ['src/content/posts', 'src/content/usecases'];
const ARCHIVED_FLAG = /^archived: true$/m;
const TAG_LINE = /^tags: \[(.*)\]$/m;

export const MIN_TAG_POSTS = 3;

export const tagSlug = (tag) => tag.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const tagsOf = (source) =>
  (TAG_LINE.exec(source)?.[1] ?? '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);

export function tagPostCounts() {
  const counts = new Map();

  for (const dir of CONTENT_DIRS) {
    for (const name of readdirSync(resolve(import.meta.dirname, dir))) {
      const source = readFileSync(resolve(import.meta.dirname, dir, name), 'utf8');
      if (ARCHIVED_FLAG.test(source)) {
        continue;
      }
      for (const slug of new Set(tagsOf(source).map(tagSlug))) {
        counts.set(slug, (counts.get(slug) ?? 0) + 1);
      }
    }
  }

  return counts;
}

export const thinTagPaths = () =>
  [...tagPostCounts()].filter(([, n]) => n < MIN_TAG_POSTS).map(([slug]) => `/tags/${slug}/`);
