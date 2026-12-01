import type { Store } from './onboarding';

export type Recent = { repo: string; ref: string; at: number };

const KEY = 'feega-cloud-recents';

export const MAX_RECENTS = 12;

const same = (a: Pick<Recent, 'repo' | 'ref'>, b: Pick<Recent, 'repo' | 'ref'>) => a.repo === b.repo && a.ref === b.ref;

export const recentsAfter = (recents: Recent[], opened: Pick<Recent, 'repo' | 'ref'>, at: number): Recent[] => [{ repo: opened.repo, ref: opened.ref, at }, ...recents.filter((r) => !same(r, opened))].slice(0, MAX_RECENTS);

export function readRecents(storage: Store): Recent[] {
  try {
    const list = JSON.parse(storage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function writeRecents(storage: Store, recents: Recent[]) {
  try {
    storage.setItem(KEY, JSON.stringify(recents));
  } catch {
    return;
  }
}
