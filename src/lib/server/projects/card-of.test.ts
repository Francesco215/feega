import { describe, expect, it } from 'vitest';
import { PresenceKind } from '$lib/projects/card';
import { cardOf } from './card-of';
import type { ProjectEntry } from './list';
import { Surface } from './store';

const entry = (over: Partial<ProjectEntry> = {}): ProjectEntry => ({
  id: 'p1',
  name: 'shop',
  framework: 'next',
  repo: 'acme/shop',
  branch: 'main',
  lastOpenedAt: '2026-12-03T09:00:00Z',
  lastEditedAt: null,
  lastEditedBy: null,
  presence: [],
  links: { live: 0, viewers: 0 },
  liveLinkId: null,
  ...over
});

describe('cardOf activity time', () => {
  it('uses the last edit when there is one', () => {
    expect(cardOf(entry({ lastEditedAt: '2026-12-03T11:00:00Z' })).at).toBe('2026-12-03T11:00:00Z');
  });

  it('falls back to the last open', () => {
    expect(cardOf(entry()).at).toBe('2026-12-03T09:00:00Z');
  });
});

describe('cardOf', () => {
  it('keeps the identity of the project', () => {
    expect(cardOf(entry())).toMatchObject({ id: 'p1', name: 'shop', framework: 'next', repo: 'acme/shop', branch: 'main', liveLinkId: null });
  });

  it('maps a local and a cloud presence to who and device', () => {
    const card = cardOf(
      entry({
        presence: [
          { userId: 'a', name: 'Ada', avatar: 'https://s.co/a.webp', surface: Surface.Local, device: 'MacBook', since: '2026-12-03T09:00:00Z' },
          { userId: 'b', name: 'Bo', avatar: null, surface: Surface.Cloud, device: null, since: '2026-12-03T09:00:00Z' }
        ]
      })
    );

    expect(card.presence).toEqual([
      { kind: PresenceKind.Local, who: 'Ada', avatar: 'https://s.co/a.webp', device: 'MacBook' },
      { kind: PresenceKind.Cloud, who: 'Bo', avatar: null }
    ]);
  });

  it('adds a live line with the viewers when a link is live', () => {
    const card = cardOf(entry({ links: { live: 1, viewers: 3 }, liveLinkId: 's1' }));

    expect(card.presence).toEqual([{ kind: PresenceKind.Live, viewers: 3 }]);
    expect(card.liveLinkId).toBe('s1');
  });

  it('falls back to the last edit when nobody is on the project', () => {
    const card = cardOf(entry({ lastEditedAt: '2026-12-03T08:00:00Z', lastEditedBy: { id: 'a', name: 'Ada', avatar: 'https://s.co/a.webp' } }));

    expect(card.presence).toEqual([{ kind: PresenceKind.Idle, who: 'Ada', avatar: 'https://s.co/a.webp', at: '2026-12-03T08:00:00Z' }]);
  });

  it('shows not edited yet for a project never edited', () => {
    expect(cardOf(entry()).presence).toEqual([{ kind: PresenceKind.Idle, who: null, avatar: null, at: null }]);
  });
});
