import { describe, expect, it } from 'vitest';
import type { LibraryEntry } from '../messages';
import { ANY_COLLECTION, Collection } from '../../../packages/library/src/collections';
import { cardHeight, collectionOptions, LibraryTab, LibraryTheme, TABS, TIERS, Tier, framedPage, liveFrame, scaleFor, templateUrl, VIEWPORTS, visible, type LibraryFilter } from './library';

const entry = (id: string, category: string, tags: string[] = [], description = '', collection = Collection.Feega): LibraryEntry => ({ id, name: id.replace('-', ' '), description, category, tags, tier: id === 'pricing' ? 'pro' : 'free', collection, page: '<!doctype html><html><head></head><body></body></html>', parts: category === 'page' ? ['Navbar', 'Footer'] : [] });

const ITEMS = [entry('hero-split', 'section', ['hero']), entry('pricing', 'section', ['plans'], 'Three tiers'), entry('badge-set', 'component', ['label']), entry('settings-page', 'app', ['form']), entry('window', 'component', ['label'], '', Collection.RetroDesktop), entry('landing', 'page', ['marketing'])];

describe('visible', () => {
  it('keeps the items of the tab', () => {
    expect(visible(ITEMS, { kind: LibraryTab.Sections, query: '', collection: ANY_COLLECTION, tier: Tier.All }).map((i) => i.id)).toEqual(['hero-split', 'pricing']);
    expect(visible(ITEMS, { kind: LibraryTab.Components, query: '', collection: Collection.Feega, tier: Tier.All }).map((i) => i.id)).toEqual(['badge-set']);
    expect(visible(ITEMS, { kind: LibraryTab.App, query: '', collection: ANY_COLLECTION, tier: Tier.All }).map((i) => i.id)).toEqual(['settings-page']);
  });

  it('keeps composed pages in the Pages tab', () => {
    expect(visible(ITEMS, { kind: LibraryTab.Pages, query: '', collection: ANY_COLLECTION, tier: Tier.All }).map((i) => i.id)).toEqual(['landing']);
    expect(TABS.map((t) => t.label)).toContain('Pages');
  });

  it('searches name, tags and description across every tab', () => {
    expect(visible(ITEMS, { kind: LibraryTab.Sections, query: 'hero', collection: ANY_COLLECTION, tier: Tier.All }).map((i) => i.id)).toEqual(['hero-split']);
    expect(visible(ITEMS, { kind: LibraryTab.Sections, query: 'PLANS', collection: ANY_COLLECTION, tier: Tier.All }).map((i) => i.id)).toEqual(['pricing']);
    expect(visible(ITEMS, { kind: LibraryTab.Sections, query: 'tiers', collection: ANY_COLLECTION, tier: Tier.All }).map((i) => i.id)).toEqual(['pricing']);
    expect(visible(ITEMS, { kind: LibraryTab.Sections, query: 'form', collection: ANY_COLLECTION, tier: Tier.All }).map((i) => i.id)).toEqual(['settings-page']);
  });

  it('keeps the items of the chosen collection, in search too', () => {
    expect(visible(ITEMS, { kind: LibraryTab.Components, query: '', collection: ANY_COLLECTION, tier: Tier.All }).map((i) => i.id)).toEqual(['badge-set', 'window']);
    expect(visible(ITEMS, { kind: LibraryTab.Components, query: '', collection: Collection.RetroDesktop, tier: Tier.All }).map((i) => i.id)).toEqual(['window']);
    expect(visible(ITEMS, { kind: LibraryTab.Sections, query: 'label', collection: Collection.Feega, tier: Tier.All }).map((i) => i.id)).toEqual(['badge-set']);
  });

  it('ignores surrounding spaces in the query', () => {
    expect(visible(ITEMS, { kind: LibraryTab.Sections, query: '  pricing ', collection: ANY_COLLECTION, tier: Tier.All }).map((i) => i.id)).toEqual(['pricing']);
  });
});

describe('collectionOptions', () => {
  it('counts each collection among the items the other filters keep', () => {
    const counts = collectionOptions(ITEMS, { kind: LibraryTab.Components, query: '', collection: Collection.RetroDesktop, tier: Tier.All }).map((o) => [o.id, o.count]);
    expect(counts).toEqual([[ANY_COLLECTION, 2], [Collection.Feega, 1], [Collection.RetroDesktop, 1]]);
  });

  it('keeps offering a collection the other filters empty', () => {
    const counts = collectionOptions(ITEMS, { kind: LibraryTab.Pages, query: '', collection: ANY_COLLECTION, tier: Tier.All }).map((o) => [o.id, o.count]);
    expect(counts).toEqual([[ANY_COLLECTION, 1], [Collection.Feega, 1], [Collection.RetroDesktop, 0]]);
  });
});

describe('tier filter', () => {
  const ALL: LibraryFilter = { kind: LibraryTab.Sections, query: '', collection: ANY_COLLECTION, tier: Tier.All };

  it('keeps only pro items', () => {
    expect(visible(ITEMS, { ...ALL, tier: Tier.Pro }).map((i) => i.id)).toEqual(['pricing']);
  });

  it('keeps only free items', () => {
    expect(visible(ITEMS, { ...ALL, tier: Tier.Free }).map((i) => i.id)).toEqual(['hero-split']);
  });

  it('combines with search and collection', () => {
    expect(visible(ITEMS, { ...ALL, query: 'label', tier: Tier.Free, collection: Collection.RetroDesktop }).map((i) => i.id)).toEqual(['window']);
  });

  it('labels every choice', () => {
    expect(TIERS.map((t) => t.label)).toEqual(['All', 'Free', 'Pro']);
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

describe('viewports', () => {
  it('lists desktop, tablet and mobile widths', () => {
    expect(VIEWPORTS.map((v) => [v.label, v.width])).toEqual([['Desktop', 1280], ['Tablet', 768], ['Mobile', 390]]);
  });
});

describe('templateUrl', () => {
  it('points at the template page on the site', () => {
    expect(templateUrl('pricing')).toBe('https://www.feega.app/templates/pricing');
  });
});

describe('cardHeight', () => {
  it('fits the card to a short item and caps a tall one at a page', () => {
    expect(cardHeight({ height: 300, background: '' }, 0.5)).toBe(150);
    expect(cardHeight({ height: 3000, background: '' }, 0.5)).toBe(400);
  });

  it('shows a full page until the item reports its size', () => {
    expect(cardHeight(undefined, 0.5)).toBe(400);
  });
});

describe('liveFrame', () => {
  const [free, pro] = [ITEMS[0], ITEMS[1]];

  it('renders a free item from its own page', () => {
    expect(liveFrame(free, LibraryTheme.Dark)).toEqual({ srcdoc: framedPage(free, LibraryTheme.Dark), sandbox: 'allow-same-origin' });
  });

  it('renders a pro item live from the public preview, in the chosen theme', () => {
    expect(liveFrame(pro, LibraryTheme.Light)).toEqual({ src: 'https://oh.feega.app/api/v1/library/pro/pricing/preview#light', sandbox: 'allow-scripts' });
    expect(liveFrame(pro, LibraryTheme.Dark)).toEqual({ src: 'https://oh.feega.app/api/v1/library/pro/pricing/preview#dark', sandbox: 'allow-scripts' });
  });
});
