import { describe, expect, it } from 'vitest';
import { OpenStep, openStep, requestStep } from './open-plan';
import type { LocalRecent } from './home-projects';

const recent = (dir: string, repo: string | null): LocalRecent => ({ dir, name: 'shop', framework: 'next', at: 0, repo });

describe('openStep', () => {
  it('focuses the tab already showing the dir', () => {
    expect(openStep([{ id: 'tab-1', dir: '/a' }, { id: 'tab-2', dir: '/b' }], '/b')).toEqual({ step: OpenStep.Focus, id: 'tab-2' });
  });

  it('adds a tab for a dir that is not open', () => {
    expect(openStep([{ id: 'tab-1', dir: '/a' }], '/b')).toEqual({ step: OpenStep.Add });
  });
});

describe('requestStep', () => {
  it('opens the local clone of the repo', () => {
    expect(requestStep([recent('/a', 'acme/shop')], 'acme/shop')).toEqual({ step: OpenStep.OpenDir, dir: '/a' });
  });

  it('asks to clone an unknown repo', () => {
    expect(requestStep([recent('/a', 'acme/other')], 'acme/shop')).toEqual({ step: OpenStep.AskClone });
  });
});
