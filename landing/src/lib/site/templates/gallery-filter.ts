import { ANY_COLLECTION, collectionChoices, inCollection, type CollectionChoice } from '../../../../../packages/library/src/collections';
import type { Template } from './template';

export const ALL = 'all';

export type GalleryFilter = { category: string; tag: string; collection: CollectionChoice };

const RULES: ((t: Template, filter: GalleryFilter) => boolean)[] = [
  (t, filter) => filter.category === ALL || t.category === filter.category,
  (t, filter) => filter.tag === ALL || t.tags.includes(filter.tag),
  (t, filter) => inCollection(t, filter.collection)
];

export const inGallery = (t: Template, filter: GalleryFilter) => RULES.every((keeps) => keeps(t, filter));

export const galleryCollections = (templates: readonly Template[], filter: GalleryFilter) =>
  collectionChoices(templates, templates.filter((t) => inGallery(t, { ...filter, collection: ANY_COLLECTION })));
