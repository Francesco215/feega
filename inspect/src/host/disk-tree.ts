import { access, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { isWebProject, type Tree } from './app-root';
import type { Folder } from './diagnosis';

export const diskTree: Tree = {
  has: (path) => access(path).then(() => true, () => false),
  dirs: (path) => readdir(path, { withFileTypes: true }).then((all) => all.filter((e) => e.isDirectory()).map((e) => e.name), () => []),
  runs: (dir) => readFile(join(dir, 'package.json'), 'utf8').then(isWebProject, () => false)
};

export const diskFolder = (dir: string): Folder => ({
  read: (name) => readFile(join(dir, name), 'utf8').catch(() => null),
  names: () => readdir(dir).catch(() => [])
});
