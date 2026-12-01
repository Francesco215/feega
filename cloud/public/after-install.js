const SYNC_STEPS = [
  { pkg: '@sveltejs/kit', bin: 'svelte-kit', args: ['sync'] },
  { pkg: 'nuxt', bin: 'nuxi', args: ['prepare'] }
];

export const CJS_BROKEN = ['vite'];
export const PATCHES_VERSION = 1;
const ROOT = '.';

const dependenciesOf = (pkg) => ({ ...pkg.dependencies, ...pkg.devDependencies });

export const syncStepsOf = (pkg) => SYNC_STEPS.filter((step) => step.pkg in dependenciesOf(pkg));

export function esmEntryOf(pkg) {
  const root = pkg.exports?.[ROOT];
  if (!CJS_BROKEN.includes(pkg.name) || typeof root !== 'object' || !root.import || !root.require) {
    return null;
  }

  const { require: _, ...esm } = root;

  return { ...pkg, exports: { ...pkg.exports, [ROOT]: esm } };
}
