import { describe, expect, it } from 'vitest';
import type { Team } from '../host/teams';
import { teamMenuOf } from './team-view';

const team = (id: string, active: boolean): Team => ({ id, name: id.toUpperCase(), slug: id, role: 'member', active });

describe('teamMenuOf', () => {
  it('has no section without teams', () => {
    expect(teamMenuOf([])).toBeNull();
  });

  it('names the active team', () => {
    expect(teamMenuOf([team('a', false), team('b', true)])?.current.id).toBe('b');
  });

  it('falls back to the first team when none is marked active', () => {
    expect(teamMenuOf([team('a', false), team('b', false)])?.current.id).toBe('a');
  });

  it('offers a switch only with more than one team', () => {
    expect(teamMenuOf([team('a', true)])?.switchable).toBe(false);
    expect(teamMenuOf([team('a', true), team('b', false)])?.switchable).toBe(true);
  });
});
