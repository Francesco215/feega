import { CATEGORY_COPY, COLLECTION_COPY, FRAMEWORK_COPY } from './copy';
import { HUB_META } from './meta';
import { TEMPLATES } from './library';
import { CATEGORY_SLUGS, COLLECTION_HUBS, HUB_FRAMEWORKS, NOINDEX_PATHS, TEMPLATES_PATH, categoryPath, collectionPath, folded, frameworkPath, templatePath } from './paths';
import { Category, type Template } from './template';

export const TEMPLATES_HEADING = 'Free UI sections and components';

export const HUB_PATHS: readonly string[] = [
  TEMPLATES_PATH,
  ...(Object.keys(CATEGORY_SLUGS) as Category[]).map(categoryPath),
  ...HUB_FRAMEWORKS.map(frameworkPath),
  ...COLLECTION_HUBS.map(collectionPath)
];

const itemPage = (t: Template) => !folded(t) && !NOINDEX_PATHS.includes(templatePath(t.id));

export const TEMPLATE_PATHS: readonly string[] = [...HUB_PATHS, ...TEMPLATES.filter(itemPage).map((t) => templatePath(t.id))];

export const TEMPLATE_TITLES: Readonly<Record<string, string>> = {
  [TEMPLATES_PATH]: TEMPLATES_HEADING,
  ...Object.fromEntries((Object.keys(CATEGORY_SLUGS) as Category[]).map((c) => [categoryPath(c), CATEGORY_COPY[c].heading])),
  ...Object.fromEntries(HUB_FRAMEWORKS.map((f) => [frameworkPath(f), FRAMEWORK_COPY[f].heading])),
  ...Object.fromEntries(COLLECTION_HUBS.map((c) => [collectionPath(c), COLLECTION_COPY[c].heading])),
  ...Object.fromEntries(TEMPLATES.filter((t) => !folded(t)).map((t) => [templatePath(t.id), t.name]))
};

export const TEMPLATES_INTRO = HUB_META.description;
