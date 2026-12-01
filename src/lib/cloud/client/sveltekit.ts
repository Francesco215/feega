const CONFIG = 'svelte.config.js';
const USER_CONFIG = 'svelte.config.vm-base.js';

export const PrefixKept = { Yes: 'yes', No: 'no' } as const;

export type Files = Record<string, Uint8Array>;

const WRAPPER = `import config from './${USER_CONFIG}';

export default { ...config, kit: { ...config.kit, paths: { ...config.kit?.paths, base: \`/preview/\${process.env.PORT}\` } } };
`;

export function sveltekitInVm(files: Files) {
  if (!files[CONFIG]) {
    return { files, prefix: PrefixKept.No };
  }

  const { [CONFIG]: user, ...rest } = files;

  return { files: { ...rest, [USER_CONFIG]: user, [CONFIG]: new TextEncoder().encode(WRAPPER) }, prefix: PrefixKept.Yes };
}

export function sveltekitOutOfVm(files: Files) {
  if (!files[USER_CONFIG]) {
    return files;
  }

  const { [USER_CONFIG]: user, [CONFIG]: _, ...rest } = files;

  return { ...rest, [CONFIG]: user };
}
