import { describe, expect, it } from 'vitest';
import { mountFresh } from './fresh-mount';

type Tree = Record<string, { file: { contents: string } }>;

function mergingVm() {
  const files = new Map<string, string>();

  return {
    files,
    fs: {
      rm: async (path: string) => [...files.keys()].filter((p) => p.startsWith(`${path}/`)).forEach((p) => files.delete(p))
    },
    mount: async (tree: Tree, { mountPoint }: { mountPoint: string }) => {
      Object.entries(tree).forEach(([name, { file }]) => files.set(`${mountPoint}/${name}`, file.contents));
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
