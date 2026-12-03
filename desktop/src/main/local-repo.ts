import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoOfRemote } from './home-projects';

const ORIGIN_URL = /\[remote "origin"\][^[]*?\burl\s*=\s*(\S+)/;

export function repoOfDir(dir: string): string | null {
  try {
    const config = readFileSync(join(dir, '.git', 'config'), 'utf8');
    const url = ORIGIN_URL.exec(config)?.[1];

    return url ? repoOfRemote(url) : null;
  } catch {
    return null;
  }
}
