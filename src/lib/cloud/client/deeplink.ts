import { isProjectPath, projectLocationOf, repoOfSlug } from '$lib/projects/paths';

export function deepLinkOf(pathname: string, search: string) {
  const repo = isProjectPath(pathname) ? repoOfSlug(pathname.replace(/\/$/, '').split('/').pop() ?? '') : null;
  if (!repo) {
    return null;
  }

  const params = new URLSearchParams(search);
  return { repo, ref: params.get('ref') ?? '', room: params.get('room') ?? '', path: params.get('path') ?? '' };
}

export const projectAddressOf = (repo: string, ref: string) => projectLocationOf(new URLSearchParams(ref ? { repo, ref } : { repo }));
