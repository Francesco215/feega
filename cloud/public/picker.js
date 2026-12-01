const GITHUB_URL = /github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?(?:\/tree\/([^/?#]+))?\/?$/;

export function repoOf(input) {
  const trimmed = input.trim();
  const url = trimmed.match(GITHUB_URL);
  const [repo, ref] = url ? [url[1], url[2]] : trimmed.split('@');
  return { repo, ref: ref ?? '' };
}
