import { describe, expect, it } from 'vitest';
import { NAV_ITEMS, NavItem, activeNav } from './nav';

describe('app navigation', () => {
  it('lists Projects, Links, Team and Settings, in that order', () => {
    expect(NAV_ITEMS.map((item) => item.id)).toEqual([NavItem.Projects, NavItem.Links, NavItem.Team, NavItem.Settings]);
  });

  it.each([
    ['/app', NavItem.Projects],
    ['/app/', NavItem.Projects],
    ['/app/p/ada--site', NavItem.Projects],
    ['/app/links', NavItem.Links],
    ['/app/team', NavItem.Team],
    ['/app/settings/profile', NavItem.Settings],
    ['/app/settings/billing', NavItem.Settings]
  ])('%s highlights %s', (path, id) => {
    expect(activeNav(path)).toBe(id);
  });

  it('highlights nothing elsewhere', () => {
    expect(activeNav('/app/admin/stats')).toBeNull();
  });
});
