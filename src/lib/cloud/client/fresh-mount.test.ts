import { describe, expect, it } from 'vitest';
import type { FileSystemTree } from '@vivari/core';
import { mountFresh } from './fresh-mount';

function mergingVm() {
  const files = new Map<string, string>();

  return {
    files,
    fs: {
      rm: async (path: string) => void [...files.keys()].filter((p) => p.startsWith(`${path}/`)).forEach((p) => files.delete(p))
    },
    mount: async (tree: FileSystemTree, { mountPoint }: { mountPoint: string }) => {
      Object.keys(tree).forEach((name) => files.set(`${mountPoint}/${name}`, name));
    }
  };
}

describe('mountFresh', () => {
  it('the second repo never sees the files of the first', async () => {
    const vm = mergingVm();

    await mountFresh(vm, { 'main.jsx': { file: { contents: 'react' } } }, '/app');
    await mountFresh(vm, { 'main.js': { file: { contents: 'vue' } } }, '/app');

    expect([...vm.files.keys()]).toEqual(['/app/main.js']);
  });
});
