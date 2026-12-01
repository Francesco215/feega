const UNSHARED = new Set(['node_modules', '.git', '.svelte-kit', '.next', 'dist', '.vite', 'package-lock.json', 'svelte.config.js']);

export const shared = (path: string) => !path.split('/').some((part) => UNSHARED.has(part));

export function writesLedger() {
  const last = new Map<string, string>();

  function isNew(path: string, content: string) {
    if (last.get(path) === content) {
      return false;
    }

    last.set(path, content);
    return true;
  }

  const took = (path: string, content: string) => last.set(path, content);

  return { isNew, took };
}
