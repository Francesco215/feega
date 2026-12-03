const NATIVE_IN_VM = new Set(['esbuild', 'rollup', 'lightningcss', 'bcrypt']);

const ROLLDOWN = 'node_modules/rolldown';
const ROLLDOWN_WASM = 'node_modules/@rolldown/binding-wasm32-wasi';

const packageName = (path: string) => path.split('node_modules/').at(-1);

function resolvedByVm(entry: Record<string, unknown>) {
  const { resolved: _, integrity: __, ...rest } = entry;
  return rest;
}

export function vmLockfile(text: string) {
  let lock: { packages?: Record<string, Record<string, unknown>> };
  try {
    lock = JSON.parse(text);
  } catch {
    return null;
  }

  const paths = Object.keys(lock.packages ?? {});
  if (paths.includes(ROLLDOWN) && !paths.includes(ROLLDOWN_WASM)) {
    return null;
  }

  const packages = Object.entries(lock.packages ?? {}).map(([path, entry]) => [path, NATIVE_IN_VM.has(packageName(path) ?? '') ? resolvedByVm(entry) : entry]);

  return JSON.stringify({ ...lock, packages: Object.fromEntries(packages) }, null, 2);
}
