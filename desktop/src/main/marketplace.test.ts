import { describe, expect, it } from 'vitest';
import { SOURCES } from '../../../packages/plugin-registry/src/registry';
import { onboardingUrlAllowed } from './onboarding-links';
import { MARKETPLACE_PLUGINS, pluginPageUrl } from './marketplace';

describe('marketplace', () => {
  it('lists every plugin in the registry', () => {
    expect(MARKETPLACE_PLUGINS.map((plugin) => plugin.id)).toEqual(SOURCES.map((source) => source.id));
  });

  it('gives every plugin an icon', () => {
    expect(MARKETPLACE_PLUGINS.every((plugin) => plugin.icon.startsWith('<svg'))).toBe(true);
  });

  it('opens every plugin page on the site', () => {
    for (const plugin of MARKETPLACE_PLUGINS) {
      expect(onboardingUrlAllowed(pluginPageUrl(plugin.id))).toBe(true);
    }
  });
});
