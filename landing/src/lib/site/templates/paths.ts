import { Collection } from '../../../../../packages/library/src/collections';
import { Category, Framework, Theme, type HubFramework } from './template';

export const TEMPLATES_PATH = '/templates';

export const FRAMEWORK_QUERY = 'framework';

export const CATEGORY_SLUGS: Readonly<Record<Category, string>> = {
  [Category.Section]: 'sections',
  [Category.Component]: 'components',
  [Category.App]: 'app',
  [Category.Page]: 'pages'
};

export const HUB_FRAMEWORKS: readonly HubFramework[] = [Framework.Svelte, Framework.React, Framework.Vue, Framework.Astro];

export const categoryPath = (category: Category) => `${TEMPLATES_PATH}/${CATEGORY_SLUGS[category]}`;

export const frameworkPath = (framework: Framework) => `${TEMPLATES_PATH}/${framework}`;

export const templatePath = (id: string) => `${TEMPLATES_PATH}/${id}`;

export const itemHref = (template: { id: string; collection: Collection }, framework?: Framework) =>
  framework && !folded(template) ? `${templatePath(template.id)}?${FRAMEWORK_QUERY}=${framework}` : templateHref(template);

export type HubCollection = Collection.Glitch | Collection.RetroDesktop;

export const COLLECTION_HUB_SLUG: Readonly<Record<HubCollection, string>> = {
  [Collection.Glitch]: 'glitch',
  [Collection.RetroDesktop]: 'retro'
};

export const COLLECTION_HUBS = Object.keys(COLLECTION_HUB_SLUG) as HubCollection[];

export const collectionPath = (collection: HubCollection) => `${TEMPLATES_PATH}/${COLLECTION_HUB_SLUG[collection]}`;

const hubbed = (collection: Collection): collection is HubCollection => collection in COLLECTION_HUB_SLUG;

export const folded = (template: { collection: Collection }): boolean => hubbed(template.collection);

export const collectionOfSlug = (slug: string): HubCollection | undefined => COLLECTION_HUBS.find((c) => COLLECTION_HUB_SLUG[c] === slug);

export const templateHref = (template: { id: string; collection: Collection }): string =>
  hubbed(template.collection) ? `${collectionPath(template.collection)}#${template.id}` : templatePath(template.id);

export const NOINDEX_IDS: readonly string[] = ['ascii-pride', 'parallax-gallery', 'hover-reveal'];

export const NOINDEX_PATHS: readonly string[] = NOINDEX_IDS.map((id) => `${TEMPLATES_PATH}/${id}`);

export const HUB_SLUGS: readonly string[] = [...Object.values(CATEGORY_SLUGS), ...HUB_FRAMEWORKS, ...Object.values(COLLECTION_HUB_SLUG)];

export const isHubSlug = (slug: string): boolean => HUB_SLUGS.includes(slug);

export const categoryOfSlug = (slug: string): Category | undefined => (Object.keys(CATEGORY_SLUGS) as Category[]).find((c) => CATEGORY_SLUGS[c] === slug);

export const PREVIEW_DIR = `${TEMPLATES_PATH}/preview`;

export const previewPath = (id: string) => `${PREVIEW_DIR}/${id}.html`;

export const TOKENS_PATH = `${TEMPLATES_PATH}/tokens.css`;

export enum VideoFormat {
  Webm = 'webm',
  Mp4 = 'mp4'
}

export const proVideoPath = (id: string, format: VideoFormat) => `/templates-shots/${id}.${format}`;

export const proPosterPath = (id: string) => `/templates-shots/${id}.webp`;

export const shotPath = (id: string, theme: Theme) => `/templates-shots/${id}-${theme}.webp`;
