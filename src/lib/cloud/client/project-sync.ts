import { projectSync, SyncSurface, type PresenceBody, type ProjectFacts } from '../../../../packages/project-sync/src/sync';

export const CLOUD_PROJECT_API = {
  seen: '/api/cloud/projects/seen',
  presence: (id: string) => `/api/cloud/projects/${id}/presence`
};

const HTTP_NOT_FOUND = 404;

class ProjectCallFailed extends Error {
  constructor(readonly status: number) {
    super(`project call failed (${status})`);
  }
}

type Deps = { repo: string; ref: string; send?: typeof fetch; edits: () => Promise<boolean> };

export function cloudProjectSync({ repo, ref, send = fetch, edits }: Deps) {
  async function post<T>(url: string, body: unknown): Promise<T> {
    const response = await send(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!response.ok) {
      throw new ProjectCallFailed(response.status);
    }

    return (await response.json()) as T;
  }

  const facts = async (): Promise<ProjectFacts> => ({ name: repo.split('/').pop() || repo, framework: null, repo, branch: ref });

  return projectSync({
    api: {
      seen: (known) => post<{ id: string }>(CLOUD_PROJECT_API.seen, known),
      presence: (id, body: PresenceBody) => post(CLOUD_PROJECT_API.presence(id), body)
    },
    surface: SyncSurface.Cloud,
    signedIn: async () => true,
    facts,
    device: null,
    isGone: (failure) => failure instanceof ProjectCallFailed && failure.status === HTTP_NOT_FOUND,
    edits
  });
}
