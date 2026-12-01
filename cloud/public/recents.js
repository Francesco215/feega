const KEY = 'feega-cloud-recents';

export const MAX_RECENTS = 12;

const same = (a, b) => a.repo === b.repo && a.ref === b.ref;

export const recentsAfter = (recents, opened, at) => [{ repo: opened.repo, ref: opened.ref, at }, ...recents.filter((r) => !same(r, opened))].slice(0, MAX_RECENTS);

export function readRecents(storage) {
  try {
    const list = JSON.parse(storage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function writeRecents(storage, recents) {
  try {
    storage.setItem(KEY, JSON.stringify(recents));
  } catch {
    return;
  }
}
