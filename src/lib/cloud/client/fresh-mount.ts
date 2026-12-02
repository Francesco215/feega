import type { FileSystemTree } from '@vivari/core';

type Mountable = {
  fs: { rm: (path: string) => Promise<void> };
  mount: (tree: FileSystemTree, options: { mountPoint: string }) => Promise<void>;
};

export async function mountFresh(vm: Mountable, tree: FileSystemTree, mountPoint: string) {
  await vm.fs.rm(mountPoint);
  await vm.mount(tree, { mountPoint });
}
