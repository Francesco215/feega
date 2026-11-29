import { describe, expect, it } from 'vitest';
import type { LibraryEntry } from '../messages';
import { ANY_COLLECTION, Collection } from '../../../packages/library/src/collections';
import { LibraryTab, LibraryTheme, collectionTabs, framedPage, scaleFor, visible } from './library';

const entry = (id: string, category: string, tags: string[] = [], description = '', collection = Collection.Feega): LibraryEntry => ({ id, name: id.replace('-', ' '), description, category, tags, tier: 'free', collection, page: '<!doctype html><html><head></head><body></body></html>' });

const ITEMS = [entry('hero-split', 'section', ['hero']), entry('pricing', 'section', ['plans'], 'Three tiers'), entry('badge-set', 'component', ['label']), entry('settings-page', 'app', ['form']), entry('window', 'component', ['label'], '', Collection.RetroDesktop)];

describe('visible', () => {
  it('keeps the items of the tab', () => {
    expect(visible(ITEMS, LibraryTab.Sections, '', ANY_COLLECTION).map((i) => i.id)).toEqual(['hero-split', 'pricing']);
    expect(visible(ITEMS, LibraryTab.Components, '', Collection.Feega).map((i) => i.id)).toEqual(['badge-set']);
    expect(visible(ITEMS, LibraryTab.App, '', ANY_COLLECTION).map((i) => i.id)).toEqual(['settings-page']);
  });

  it('searches name, tags and description across every tab', () => {
    expect(visible(ITEMS, LibraryTab.Sections, 'hero', ANY_COLLECTION).map((i) => i.id)).toEqual(['hero-split']);
    expect(visible(ITEMS, LibraryTab.Sections, 'PLANS', ANY_COLLECTION).map((i) => i.id)).toEqual(['pricing']);
    expect(visible(ITEMS, LibraryTab.Sections, 'tiers', ANY_COLLECTION).map((i) => i.id)).toEqual(['pricing']);
    expect(visible(ITEMS, LibraryTab.Sections, 'form', ANY_COLLECTION).map((i) => i.id)).toEqual(['settings-page']);
  });

  it('keeps the items of the chosen collection, in search too', () => {
    expect(visible(ITEMS, LibraryTab.Components, '', ANY_COLLECTION).map((i) => i.id)).toEqual(['badge-set', 'window']);
    expect(visible(ITEMS, LibraryTab.Components, '', Collection.RetroDesktop).map((i) => i.id)).toEqual(['window']);
    expect(visible(ITEMS, LibraryTab.Sections, 'label', Collection.Feega).map((i) => i.id)).toEqual(['badge-set']);
  });

  it('ignores surrounding spaces in the query', () => {
    expect(visible(ITEMS, LibraryTab.Sections, '  pricing ', ANY_COLLECTION).map((i) => i.id)).toEqual(['pricing']);
  });
});

describe('collectionTabs', () => {
  it('offers any collection, then the collections that have items', () => {
    expect(collectionTabs(ITEMS)).toEqual([
      { id: ANY_COLLECTION, label: 'All' },
      { id: Collection.Feega, label: 'Feega' },
      { id: Collection.RetroDesktop, label: 'Retro desktop' }
    ]);
    expect(collectionTabs(ITEMS.slice(0, 1)).map((t) => t.id)).toEqual([ANY_COLLECTION, Collection.Feega]);
  });
});

describe('framedPage', () => {
  it('forces the theme on the page root', () => {
    expect(framedPage(ITEMS[0], LibraryTheme.Dark)).toContain('<html data-theme="dark">');
    expect(framedPage(ITEMS[0], LibraryTheme.Light)).toContain('<html data-theme="light">');
  });
});

describe('scaleFor', () => {
  it('shrinks the desktop page to the card width', () => {
    expect(scaleFor(320)).toBe(0.25);
    expect(scaleFor(0)).toBe(0);
  });
});
