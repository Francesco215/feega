import { describe, expect, it } from 'vitest';
import { bindingFits, type BoundProject } from './binding';

const WITH_REPO: BoundProject = { id: 'p1', repo: 'acme/shop', createdBy: 'ada' };
const WITHOUT_REPO: BoundProject = { id: 'p2', repo: null, createdBy: 'ada' };

describe('bindingFits', () => {
  it('accepts the same repo, whatever the case, from anyone in the team', () => {
    expect(bindingFits(WITH_REPO, { userId: 'bob', repo: 'Acme/Shop' })).toBe(true);
  });

  it.each([null, 'evil/shop', 'acme/other'])('refuses a repo project when the host reports %s', (repo) => {
    expect(bindingFits(WITH_REPO, { userId: 'ada', repo })).toBe(false);
  });

  it('accepts a project without a repo only from the member who created it', () => {
    expect(bindingFits(WITHOUT_REPO, { userId: 'ada', repo: null })).toBe(true);
    expect(bindingFits(WITHOUT_REPO, { userId: 'bob', repo: null })).toBe(false);
  });
});
