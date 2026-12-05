import { Binding, type BoundProject } from './binding';

export enum Access {
  None = 'none',
  Read = 'read',
  Push = 'push'
}

export type RepoAccess = (userId: string, repo: string) => Promise<Access>;

type Cache = { ttlMs: number; now: () => number };

export const ACCESS_TTL_MS = 10 * 60 * 1000;

export async function proven(binding: Binding, project: BoundProject, userId: string, access: RepoAccess): Promise<Binding> {
  if (binding !== Binding.Bound || project.repo === null) {
    return binding;
  }

  return (await access(userId, project.repo)) === Access.Push ? Binding.Bound : Binding.Unbound;
}

export function cachedAccess(access: RepoAccess, { ttlMs, now }: Cache): RepoAccess {
  const answers = new Map<string, { access: Access; until: number }>();

  return async (userId, repo) => {
    const key = `${userId}\n${repo.toLowerCase()}`;
    const known = answers.get(key);
    if (known && now() < known.until) {
      return known.access;
    }

    try {
      const fresh = await access(userId, repo);
      answers.set(key, { access: fresh, until: now() + ttlMs });

      return fresh;
    } catch {
      return Access.None;
    }
  };
}
