import type { Team, TeamsApi } from './teams';

export type TeamsHostDeps = {
  api: TeamsApi | undefined;
  signedIn: () => Promise<boolean>;
  shown: (teams: Team[]) => unknown;
  openExternal: (url: string) => unknown;
  reseen: () => void;
};

export function teamsHost({ api, signedIn, shown, openExternal, reseen }: TeamsHostDeps) {
  const teamsOf = async (): Promise<Team[]> => {
    if (!api || !(await signedIn())) {
      return [];
    }
    return api.teams().catch(() => []);
  };

  async function show(): Promise<void> {
    if (!api) {
      return;
    }
    await shown(await teamsOf());
  }

  async function choose(id: string): Promise<void> {
    if (!api) {
      return;
    }
    const switched = await api.chooseTeam(id).then(() => true, () => false);
    if (switched) {
      reseen();
    }
    await show();
  }

  function manage(): void {
    if (api) {
      openExternal(api.teamUrl);
    }
  }

  return { show, choose, manage };
}
