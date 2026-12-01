const GITHUB_URL = /github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?(?:\/tree\/([^/?#]+))?\/?$/;

export function repoOf(input) {
  const trimmed = input.trim();
  const url = trimmed.match(GITHUB_URL);
  const [repo, ref] = url ? [url[1], url[2]] : trimmed.split('@');
  return { repo, ref: ref ?? '' };
}

export const reposMatching = (repos, query) => repos.filter((r) => r.name.toLowerCase().includes(query.trim().toLowerCase()));

export const openTarget = (repo, branch, defaultBranch) => (branch && branch !== defaultBranch ? `${repo}@${branch}` : repo);

export const branchChoices = (fetched, defaultBranch) => (defaultBranch ? [defaultBranch, ...fetched.filter((name) => name !== defaultBranch)] : fetched);

export const branchesMatching = (names, query) => names.filter((name) => name.toLowerCase().includes(query.trim().toLowerCase()));

export const enterBranch = (matches, selected) => (matches.includes(selected) ? selected : matches[0]);

export const byUpdate = (repos) => [...repos].sort((a, b) => Date.parse(b.updated ?? 0) - Date.parse(a.updated ?? 0));
