import { realpath } from 'node:fs/promises';
import { dirname, join, sep } from 'node:path';

type Files = { read: (path: string) => Promise<string | null>; write: (path: string, content: string) => Promise<void> };

const OUTSIDE = 'The path resolves outside the project.';

async function nearestReal(path: string): Promise<string> {
  try {
    return await realpath(path);
  } catch {
    const parent = dirname(path);

    return parent === path ? path : nearestReal(parent);
  }
}

export async function realInside(root: string, path: string): Promise<boolean> {
  const [base, target] = await Promise.all([realpath(root), nearestReal(join(root, path))]);

  return target === base || target.startsWith(base + sep);
}

export function contained(root: string, { read, write }: Files): Files {
  return {
    read: async (path) => ((await realInside(root, path)) ? read(path) : null),
    write: async (path, content) => {
      if (!(await realInside(root, path))) {
        throw new Error(OUTSIDE);
      }

      return write(path, content);
    }
  };
}
