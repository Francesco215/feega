import type { Collection } from '../../../../../packages/library/src/collections';
import { pageFonts, pageListing, type PageShape } from '../../../../../packages/library/src/page-model';
import { folded } from './paths';
import { Category, Tier, type Template } from './template';

type Manifest = {
  id: string;
  name: string;
  description: string;
  category: Category;
  tags: string[];
  fonts: { family: string; weights: number[] }[];
  tier: Tier;
  collection: Collection;
};

const MANIFESTS = import.meta.glob<Manifest>(['../../../../../packages/library/items/*/manifest.json', '../../../../../packages/library/pro/*/manifest.json'], { eager: true, import: 'default' });

const PAGES = import.meta.glob<PageShape>('../../../../../packages/library/pages/*/manifest.json', { eager: true, import: 'default' });

const CATEGORY_ORDER: readonly Category[] = [Category.Page, Category.Section, Category.Component, Category.App];

const byCategoryThenName = (a: Template, b: Template) =>
  CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.name.localeCompare(b.name);

const ITEMS: readonly Template[] = Object.values(MANIFESTS).map((m) => ({
  id: m.id,
  name: m.name,
  description: m.description,
  category: m.category,
  tags: m.tags,
  fonts: m.fonts,
  tier: m.tier,
  collection: m.collection,
  parts: []
}));

const pageOf = (page: PageShape): Template => {
  const listing = pageListing(page, ITEMS);

  return {
    ...listing,
    category: Category.Page,
    tier: listing.tier as Tier,
    fonts: pageFonts(ITEMS.filter((item) => page.parts.includes(item.id)))
  };
};

export const TEMPLATES: readonly Template[] = [...ITEMS, ...Object.values(PAGES).map(pageOf)].sort(byCategoryThenName);

export const PREVIEWABLE: readonly Template[] = TEMPLATES.filter((t) => t.tier === Tier.Free);

export const templateById = (id: string): Template | undefined => TEMPLATES.find((t) => t.id === id);

export const isTemplateId = (id: string): boolean => {
  const template = templateById(id);

  return template !== undefined && !folded(template);
};

export const ALL_TAGS: readonly string[] = [...new Set(TEMPLATES.flatMap((t) => t.tags))].sort();
