import { describe, expect, it } from 'vitest';
import { ANY_COLLECTION, Collection } from '../../../../../packages/library/src/collections';
import { ALL, galleryCollections, inGallery } from './gallery-filter';
import { TEMPLATES } from './library';

const RETRO = { ...TEMPLATES[0], id: 'retro-window', collection: Collection.RetroDesktop, category: TEMPLATES[0].category };
const OTHER = TEMPLATES.find((t) => t.category !== RETRO.category)!;

describe('the gallery filter', () => {
  it('counts each collection among the templates the category and tag keep', () => {
    const templates = [OTHER, RETRO];
    const filter = { category: RETRO.category, tag: ALL, collection: ANY_COLLECTION };
    expect(galleryCollections(templates, filter).map((o) => [o.id, o.count])).toEqual([[ANY_COLLECTION, 1], [OTHER.collection, 0], [Collection.RetroDesktop, 1]]);
  });

  it('keeps a template that passes every filter', () => {
    expect(inGallery(RETRO, { category: RETRO.category, tag: ALL, collection: Collection.RetroDesktop })).toBe(true);
    expect(inGallery(RETRO, { category: RETRO.category, tag: ALL, collection: Collection.Feega })).toBe(false);
  });
});
