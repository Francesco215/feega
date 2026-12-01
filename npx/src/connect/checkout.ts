import { resolve } from 'node:path';
import type { Room } from './code';

export type Git = (args: string[], cwd: string) => Promise<string>;

type Where = Room & { cwd: string; git: Git; has: (dir: string) => boolean };

const DEFAULT_REF = 'HEAD';
const REMOTE_REPO = /github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/i;

export const sameRepo = (remote: string, repo: string): boolean => remote.trim().match(REMOTE_REPO)?.[1].toLowerCase() === repo.toLowerCase();

async function holds(dir: string, { repo, ref, git }: Where): Promise<boolean> {
  const remote = await git(['remote', 'get-url', 'origin'], dir).catch(() => '');
  if (!sameRepo(remote, repo)) {
    return false;
  }

  const branch = (await git(['rev-parse', '--abbrev-ref', 'HEAD'], dir).catch(() => '')).trim();
  return ref === DEFAULT_REF || branch === ref;
}

export async function checkoutOf(where: Where): Promise<string> {
  if (await holds(where.cwd, where)) {
    return where.cwd;
  }

  const dir = resolve(where.cwd, where.repo.split('/')[1]);
  if (where.has(dir) && (await holds(dir, where))) {
    return dir;
  }

  const branch = where.ref === DEFAULT_REF ? [] : ['--branch', where.ref];
  await where.git(['clone', '--depth', '1', ...branch, `https://github.com/${where.repo}.git`, dir], where.cwd);
  return dir;
}
