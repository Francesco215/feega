import { describe, expect, it } from 'vitest';
import type { ProjectEntry } from '$lib/server/projects/list';
import { Surface } from '$lib/server/projects/store';
import { presenceOfEntry, projectInfoOf } from './entry-ports';

const entry: ProjectEntry = {
  id: 'p1',
  sandbox: null,
  name: 'shop',
  framework: 'next',
  repo: 'acme/shop',
  branch: 'main',
  lastOpenedAt: '2026-12-03T09:00:00Z',
  lastEditedAt: '2026-12-03T10:00:00Z',
  lastEditedBy: { id: 'u1', name: 'Ada', avatar: null },
  presence: [{ userId: 'u2', name: 'Bo', avatar: null, surface: Surface.Local, device: 'MacBook', since: '2026-12-03T10:05:00Z' }],
  links: { live: 0, viewers: 0 },
  liveLinkId: null
};

describe('entry ports', () => {
  it('describes a team project for the tools', () => {
    expect(projectInfoOf('org-1', entry)).toEqual({ id: 'p1', orgId: 'org-1', name: 'shop', repo: 'acme/shop', branch: 'main', lastEditedAt: '2026-12-03T10:00:00Z', lastEditedBy: 'Ada' });
  });

  it('leaves the editor empty when nobody edited yet', () => {
    expect(projectInfoOf('org-1', { ...entry, lastEditedBy: null, lastEditedAt: null })).toMatchObject({ lastEditedBy: null, lastEditedAt: null });
  });

  it('lists who is on the project and where', () => {
    expect(presenceOfEntry(entry)).toEqual([{ name: 'Bo', surface: 'local', device: 'MacBook', since: '2026-12-03T10:05:00Z' }]);
  });
});
