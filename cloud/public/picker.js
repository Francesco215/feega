const GITHUB_URL = /github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?(?:\/tree\/([^/?#]+))?\/?$/;

export function repoOf(input) {
  const trimmed = input.trim();
  const url = trimmed.match(GITHUB_URL);
  const [repo, ref] = url ? [url[1], url[2]] : trimmed.split('@');
  return { repo, ref: ref ?? '' };
}

export const reposMatching = (repos, query) => repos.filter((r) => r.name.toLowerCase().includes(query.trim().toLowerCase()));

export const openTarget = (repo, branch, defaultBranch) => (branch && branch !== defaultBranch ? `${repo}@${branch}` : repo);
