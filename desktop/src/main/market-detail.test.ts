import { describe, expect, it } from 'vitest';
import { ANY_COLLECTION, PRO_DIR, libraryListings, loadItems, loadPages } from '../../../packages/library/src/index';
import { MARKETPLACE_PLUGINS, componentItems } from './marketplace';
import { DETAIL_SECTIONS, DEVICE_WIDTH, Device, DetailKind, DetailSection, PreviewTheme, UseState, findItem, marketKey, previewSrc, useStateOf } from './market-detail';

const manifests = libraryListings([...loadItems(), ...loadItems(PRO_DIR)], loadPages());
const components = componentItems(manifests, ANY_COLLECTION);

describe('market detail', () => {
  it('gives every item a kind: plugin, page or component', () => {
    expect(MARKETPLACE_PLUGINS.every((item) => item.kind === DetailKind.Plugin)).toBe(true);
    expect(components.find((item) => item.id === 'landing')!.kind).toBe(DetailKind.Page);
    expect(components.filter((item) => item.kind === DetailKind.Component).length).toBeGreaterThan(0);
  });

  it('describes every item', () => {
    for (const item of [...MARKETPLACE_PLUGINS, ...components]) {
      expect(item.description.length).toBeGreaterThan(0);
    }
  });

  it('previews components and pages, installs plugins', () => {
    expect(DETAIL_SECTIONS[DetailKind.Component]).toContain(DetailSection.Preview);
    expect(DETAIL_SECTIONS[DetailKind.Page]).toContain(DetailSection.Preview);
    expect(DETAIL_SECTIONS[DetailKind.Plugin]).not.toContain(DetailSection.Preview);
    expect(DETAIL_SECTIONS[DetailKind.Plugin]).toContain(DetailSection.Does);
    for (const kind of Object.values(DetailKind)) {
      expect(DETAIL_SECTIONS[kind]).toContain(DetailSection.Use);
    }
  });

  it('sizes the preview like the site', () => {
    expect(DEVICE_WIDTH[Device.Desktop]).toBe(1280);
    expect(DEVICE_WIDTH[Device.Tablet]).toBe(768);
    expect(DEVICE_WIDTH[Device.Mobile]).toBe(375);
  });

  it('themes the preview through its hash', () => {
    expect(previewSrc('https://www.feega.app/templates/preview/x.html', PreviewTheme.Light)).toBe('https://www.feega.app/templates/preview/x.html#light');
  });

  it('finds the open item, or none', () => {
    expect(findItem(components, 'landing')?.id).toBe('landing');
    expect(findItem(components, null)).toBeUndefined();
    expect(findItem(components, 'gone')).toBeUndefined();
  });

  it('keys the grid and each detail apart', () => {
    expect(marketKey('components', 'all', null)).not.toBe(marketKey('components', 'all', 'landing'));
  });

  it('uses an item in the open project, or asks for one', () => {
    expect(useStateOf(1)).toBe(UseState.Focus);
    expect(useStateOf(0)).toBe(UseState.NeedsProject);
  });
});
