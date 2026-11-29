import { describe, expect, it } from 'vitest';
import { PRO_DIR, loadItems } from '../../../packages/library/src/index';
import { SOURCES } from '../../../packages/plugin-registry/src/registry';
import { onboardingUrlAllowed } from './onboarding-links';
import { MARKETPLACE_PLUGINS, componentItems } from './marketplace';

const components = componentItems([...loadItems(), ...loadItems(PRO_DIR)]);

describe('marketplace', () => {
  it('lists every plugin in the registry', () => {
    expect(MARKETPLACE_PLUGINS.map((plugin) => plugin.id)).toEqual(SOURCES.map((source) => source.id));
  });

  it('lists every library component, free and pro', () => {
    expect(components.length).toBe(loadItems().length + loadItems(PRO_DIR).length);
  });

  it('opens every plugin and component page on the site', () => {
    for (const item of [...MARKETPLACE_PLUGINS, ...components]) {
      expect(onboardingUrlAllowed(item.url)).toBe(true);
    }
  });

  it('shows free components live and keeps pro ones closed', () => {
    for (const item of components) {
      expect(Boolean(item.live)).toBe(item.tier === 'free');
    }
    for (const item of components.filter((one) => one.live)) {
      expect(onboardingUrlAllowed(item.live as string)).toBe(true);
    }
  });

  it('refuses other site pages', () => {
    expect(onboardingUrlAllowed('https://www.feega.app/pricing')).toBe(false);
    expect(onboardingUrlAllowed('https://www.feega.app.evil.example/plugins/x')).toBe(false);
  });
});
