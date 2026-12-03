import { describe, expect, it } from 'vitest';
import { LIVE_LINK_EXPLAINER, LIVE_LINK_NAME, copyLabel, expiryLabel, openedBy, otherRole, roleLabel, roleToggleLabel, visibilityLabel } from './share-view';

const NOW = Date.parse('2026-11-21T10:00:00Z');

describe('share view labels', () => {
  it('says how long is left', () => {
    expect(expiryLabel('2026-11-21T10:45:00Z', NOW)).toBe('in 45 min');
    expect(expiryLabel('2026-11-21T13:30:00Z', NOW)).toBe('in 3 h 30 min');
    expect(expiryLabel('2026-11-21T13:00:00Z', NOW)).toBe('in 3 h');
  });

  it('does not show a past or missing end', () => {
    expect(expiryLabel('2026-11-21T09:00:00Z', NOW)).toBe('now');
    expect(expiryLabel(undefined, NOW)).toBe('');
    expect(expiryLabel('nonsense', NOW)).toBe('');
  });

  it('names the roles', () => {
    expect(roleLabel('editor')).toBe('Editor');
    expect(roleLabel('viewer')).toBe('Viewer');
  });

  it('offers the other role and says what it does', () => {
    expect(otherRole('viewer')).toBe('editor');
    expect(otherRole('editor')).toBe('viewer');
    expect(roleToggleLabel('viewer')).toBe('Make editor');
    expect(roleToggleLabel('editor')).toBe('Make viewer');
  });

  it('labels the copy button', () => {
    expect(copyLabel(false)).toBe('Copy');
    expect(copyLabel(true)).toBe('Copied');
  });
});

describe('share visibility labels', () => {
  it('names who can open the link', () => {
    expect(visibilityLabel('link')).toBe('Anyone with the link');
    expect(visibilityLabel('org')).toBe('Only collaborators');
  });

  it('says what a visitor needs to open it', () => {
    expect(openedBy('link')).toBe('Anyone with the link can open it after signing in to Feega with a free account.');
    expect(openedBy('org')).toBe('Only members of your team can open it, after signing in to Feega.');
  });
});

describe('the kind of link the panel creates', () => {
  it('is a Live link that runs on the computer, for every supported app', () => {
    expect(LIVE_LINK_NAME).toBe('Live link');
    expect(LIVE_LINK_EXPLAINER).toMatch(/runs on your computer/);
    expect(LIVE_LINK_EXPLAINER).toMatch(/every app Feega supports/);
    expect(LIVE_LINK_EXPLAINER).toMatch(/Cloud link/);
  });
});
