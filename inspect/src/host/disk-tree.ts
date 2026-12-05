import { access, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { isWebProject, type Tree } from './app-root';

export const diskTree: Tree = {
  has: (path) => access(path).then(() => true, () => false),
  dirs: (path) => readdir(path, { withFileTypes: true }).then((all) => all.filter((e) => e.isDirectory()).map((e) => e.name), () => []),
  runs: (dir) => readFile(join(dir, 'package.json'), 'utf8').then(isWebProject, () => false)
};
