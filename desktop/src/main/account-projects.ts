import { type AccountProject } from './home-projects';

export type AccountProjects = () => Promise<AccountProject[] | null>;

type Deps = { base: string; token: () => Promise<string | null>; fetch?: typeof fetch };

export function httpAccountProjects({ base, token, fetch: send = fetch }: Deps): AccountProjects {
  return async () => {
    const bearer = await token();
    if (!bearer) {
      return null;
    }
    try {
      const response = await send(`${base}/api/v1/projects`, { headers: { authorization: `Bearer ${bearer}` } });
      if (!response.ok) {
        return null;
      }
      return ((await response.json()) as { projects: AccountProject[] }).projects;
    } catch {
      return null;
    }
  };
}
