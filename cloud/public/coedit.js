const UNSHARED = new Set(['node_modules', '.git', '.svelte-kit', '.next', 'dist', '.vite', 'package-lock.json', 'svelte.config.js']);

export const shared = (path) => !path.split('/').some((part) => UNSHARED.has(part));

export function writesLedger() {
  const last = new Map();

  function isNew(path, content) {
    if (last.get(path) === content) {
      return false;
    }

    last.set(path, content);
    return true;
  }

  const took = (path, content) => last.set(path, content);

  return { isNew, took };
}
