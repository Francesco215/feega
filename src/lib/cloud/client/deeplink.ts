export const DEEP_LINK_PATH = '/app/cloud/open';

const REPO = /^[\w.-]+\/[\w.-]+$/;

export function deepLinkOf(pathname: string, search: string) {
  const params = new URLSearchParams(search);
  const repo = params.get('repo') ?? '';
  if (pathname !== DEEP_LINK_PATH || !REPO.test(repo)) {
    return null;
  }

  return { repo, ref: params.get('ref') ?? '', room: params.get('room') ?? '', path: params.get('path') ?? '' };
}
