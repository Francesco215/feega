export type Pkg = { name?: string; version?: string; dependencies?: Record<string, string>; devDependencies?: Record<string, string>; exports?: Record<string, unknown> };

const SYNC_STEPS = [
  { pkg: '@sveltejs/kit', bin: 'svelte-kit', args: ['sync'] },
  { pkg: 'nuxt', bin: 'nuxi', args: ['prepare'] }
];

export const CJS_BROKEN = ['vite'];
export const PATCHES_VERSION = 1;
const ROOT = '.';

const dependenciesOf = (pkg: Pkg) => ({ ...pkg.dependencies, ...pkg.devDependencies });

export const syncStepsOf = (pkg: Pkg) => SYNC_STEPS.filter((step) => step.pkg in dependenciesOf(pkg));

type SyncStep = (typeof SYNC_STEPS)[number];

export const syncFailureOf = ({ bin, args }: SyncStep, code: number) => (code === 0 ? null : new Error(`${bin} ${args.join(' ')} exited with ${code}, see the log`));

export function esmEntryOf(pkg: Pkg): Pkg | null {
  const root = pkg.exports?.[ROOT] as Record<string, unknown> | undefined;
  if (!pkg.name || !CJS_BROKEN.includes(pkg.name) || typeof root !== 'object' || root === null || !root.import || !root.require) {
    return null;
  }

  const { require: _, ...esm } = root;

  return { ...pkg, exports: { ...pkg.exports, [ROOT]: esm } };
}
