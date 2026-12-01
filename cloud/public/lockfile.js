const NATIVE_IN_VM = new Set(['esbuild', 'rollup', 'lightningcss', 'bcrypt']);

const packageName = (path) => path.split('node_modules/').at(-1);

function resolvedByVm(entry) {
  const { resolved: _, integrity: __, ...rest } = entry;
  return rest;
}

export function vmLockfile(text) {
  let lock;
  try {
    lock = JSON.parse(text);
  } catch {
    return null;
  }

  const packages = Object.entries(lock.packages ?? {}).map(([path, entry]) => [path, NATIVE_IN_VM.has(packageName(path)) ? resolvedByVm(entry) : entry]);

  return JSON.stringify({ ...lock, packages: Object.fromEntries(packages) }, null, 2);
}
