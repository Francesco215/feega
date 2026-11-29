import { describe, expect, it } from 'vitest';
import { lastSessionOf } from './last-session';
import { LeftTab } from './tabs';
import { Scheme } from './focus';

describe('the last session', () => {
  it('starts on Layers, the page scheme and no component', () => {
    expect(lastSessionOf(undefined)).toEqual({ leftTab: LeftTab.Layers, scheme: null, theme: null, component: null });
  });

  it('brings back the left tab, theme and open component', () => {
    const saved = { leftTab: LeftTab.Components, scheme: Scheme.Dark, theme: 'dark', component: { name: 'Button', file: 'src/Button.svelte' } };

    expect(lastSessionOf(saved)).toEqual(saved);
  });

  it('drops a field it does not recognise', () => {
    expect(lastSessionOf({ leftTab: 'chat', scheme: 'sepia', theme: 4, component: { name: 'Button' } })).toEqual(lastSessionOf(undefined));
  });
});
