import { describe, expect, it } from 'vitest';
import { projectsOf } from './projects-of';

describe('projectsOf', () => {
  it('lists no projects until the projects table lands', async () => {
    await expect(projectsOf('org-1')).resolves.toEqual([]);
  });
});
