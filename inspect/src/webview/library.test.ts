import { describe, expect, it } from 'vitest';
import type { LibraryEntry } from '../messages';
import { ANY_COLLECTION, Collection } from '../../../packages/library/src/collections';
import { LibraryTab, LibraryTheme, TABS, framedPage, scaleFor, visible } from './library';

const entry = (id: string, category: string, tags: string[] = [], description = '', collection = Collection.Feega): LibraryEntry => ({ id, name: id.replace('-', ' '), description, category, tags, tier: 'free', collection, page: '<!doctype html><html><head></head><body></body></html>', parts: category === 'page' ? ['Navbar', 'Footer'] : [] });

const ITEMS = [entry('hero-split', 'section', ['hero']), entry('pricing', 'section', ['plans'], 'Three tiers'), entry('badge-set', 'component', ['label']), entry('settings-page', 'app', ['form']), entry('window', 'component', ['label'], '', Collection.RetroDesktop), entry('landing', 'page', ['marketing'])];

describe('visible', () => {
  it('keeps the items of the tab', () => {
    expect(visible(ITEMS, LibraryTab.Sections, '', ANY_COLLECTION).map((i) => i.id)).toEqual(['hero-split', 'pricing']);
    expect(visible(ITEMS, LibraryTab.Components, '', Collection.Feega).map((i) => i.id)).toEqual(['badge-set']);
    expect(visible(ITEMS, LibraryTab.App, '', ANY_COLLECTION).map((i) => i.id)).toEqual(['settings-page']);
  });

  it('keeps composed pages in the Pages tab', () => {
    expect(visible(ITEMS, LibraryTab.Pages, '', ANY_COLLECTION).map((i) => i.id)).toEqual(['landing']);
    expect(TABS.map((t) => t.label)).toContain('Pages');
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
