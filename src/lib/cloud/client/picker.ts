const GITHUB_URL = /github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?(?:\/tree\/([^/?#]+))?\/?$/;

export function repoOf(input: string) {
  const trimmed = input.trim();
  const url = trimmed.match(GITHUB_URL);
  const [repo, ref] = url ? [url[1], url[2]] : trimmed.split('@');
  return { repo, ref: ref ?? '' };
}

export const reposMatching = <T extends { name: string }>(repos: T[], query: string) => repos.filter((r) => r.name.toLowerCase().includes(query.trim().toLowerCase()));

export const openTarget = (repo: string, branch: string, defaultBranch: string) => (branch && branch !== defaultBranch ? `${repo}@${branch}` : repo);

export const branchChoices = (fetched: string[], defaultBranch: string) => (defaultBranch ? [defaultBranch, ...fetched.filter((name) => name !== defaultBranch)] : fetched);

export const branchesMatching = (names: string[], query: string) => names.filter((name) => name.toLowerCase().includes(query.trim().toLowerCase()));

export const enterBranch = (matches: string[], selected: string) => (matches.includes(selected) ? selected : matches[0]);

export const byUpdate = <T extends { updated?: string }>(repos: T[]) => [...repos].sort((a, b) => Date.parse(String(b.updated ?? 0)) - Date.parse(String(a.updated ?? 0)));

export const refetchOnFocus = (target: EventTarget, picking: () => boolean, load: () => void) =>
  target.addEventListener('focus', () => {
    if (picking()) {
      load();
    }
  });
