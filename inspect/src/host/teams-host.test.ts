import { describe, expect, it } from 'vitest';
import { teamsHost } from './teams-host';
import type { Team, TeamsApi } from './teams';

const ACME: Team = { id: 'o1', name: 'Acme', slug: 'acme', role: 'owner', active: true };
const SIDE: Team = { id: 'o2', name: 'Side', slug: 'side', role: 'member', active: false };

function setup(over: { signedIn?: boolean; api?: Partial<TeamsApi> } = {}) {
  const sent: Team[][] = [];
  const opened: string[] = [];
  const calls: string[] = [];
  let teams = [ACME, SIDE];
  const api: TeamsApi = {
    teamUrl: 'https://oh.test/app/team',
    teams: async () => teams,
    chooseTeam: async (id) => {
      calls.push(`choose:${id}`);
      teams = teams.map((team) => ({ ...team, active: team.id === id }));
    },
    ...over.api
  };
  const host = teamsHost({ api, signedIn: async () => over.signedIn ?? true, shown: (teams) => void sent.push(teams), openExternal: (url) => void opened.push(url), reseen: () => void calls.push('reseen') });

  return { host, sent, opened, calls };
}

describe('teamsHost', () => {
  it('shows the teams of a signed in user', async () => {
    const { host, sent } = setup();

    await host.show();

    expect(sent).toEqual([[ACME, SIDE]]);
  });

  it('shows no teams when signed out, without asking the server', async () => {
    const { host, sent, calls } = setup({ signedIn: false, api: { teams: async () => Promise.reject(new Error('called')) } });

    await host.show();

    expect(sent).toEqual([[]]);
    expect(calls).toEqual([]);
  });

  it('hides the section when the server cannot be reached', async () => {
    const { host, sent } = setup({ api: { teams: async () => Promise.reject(new Error('offline')) } });

    await host.show();

    expect(sent).toEqual([[]]);
  });

  it('switches the team, reports the project again, then shows the new active one', async () => {
    const { host, sent, calls } = setup();

    await host.choose('o2');

    expect(calls).toEqual(['choose:o2', 'reseen']);
    expect(sent).toEqual([[{ ...ACME, active: false }, { ...SIDE, active: true }]]);
  });

  it('keeps the old team and does not report again when the switch is refused', async () => {
    const { host, sent, calls } = setup({ api: { chooseTeam: async () => Promise.reject(new Error('not a member')) } });

    await host.choose('o9');

    expect(calls).toEqual([]);
    expect(sent).toEqual([[ACME, SIDE]]);
  });

  it('opens the team page of the web app in the browser', () => {
    const { host, opened } = setup();

    host.manage();

    expect(opened).toEqual(['https://oh.test/app/team']);
  });

  it('does nothing without a team api', async () => {
    const sent: Team[][] = [];
    const host = teamsHost({ api: undefined, signedIn: async () => true, shown: (teams) => void sent.push(teams), openExternal: () => undefined, reseen: () => undefined });

    await host.show();
    await host.choose('o1');
    host.manage();

    expect(sent).toEqual([]);
  });
});
