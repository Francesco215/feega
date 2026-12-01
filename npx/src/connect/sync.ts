import { isAbsolute, relative, resolve } from 'node:path';

export type Disk = { read: (path: string) => Promise<string | null>; write: (path: string, content: string) => Promise<void> };

type SyncDeps = { disk: Disk; send: (path: string, content: string) => void };

const UNSHARED = new Set(['node_modules', '.git', '.svelte-kit', '.next', 'dist', 'build', '.vite', '.feega', 'package-lock.json']);

export const synced = (path: string): boolean => !path.split(/[\\/]/).some((part) => UNSHARED.has(part));

const STATUS_PATH = /^.. (?:.* -> )?(.+)$/;
const DELETED = /^.D|^D/;

export const changedPaths = (status: string): string[] =>
  status
    .split('\n')
    .filter((line) => line && !DELETED.test(line))
    .map((line) => line.match(STATUS_PATH)?.[1] ?? '')
    .filter(Boolean);

export function insideOf(root: string, path: string): string | null {
  if (isAbsolute(path)) {
    return null;
  }

  const full = resolve(root, path);
  const back = relative(root, full);
  return back.startsWith('..') || isAbsolute(back) ? null : full;
}

export function fileSync({ disk, send }: SyncDeps) {
  const last = new Map<string, string>();

  async function took(path: string, content: string) {
    last.set(path, content);
    await disk.write(path, content);
  }

  async function changed(path: string) {
    if (!synced(path)) {
      return;
    }

    const content = await disk.read(path);
    if (content === null || last.get(path) === content) {
      return;
    }

    last.set(path, content);
    send(path, content);
  }

  async function resend(paths: string[]) {
    for (const path of paths.filter(synced)) {
      const content = await disk.read(path);
      if (content !== null) {
        last.set(path, content);
        send(path, content);
      }
    }
  }

  return { took, changed, resend };
}
