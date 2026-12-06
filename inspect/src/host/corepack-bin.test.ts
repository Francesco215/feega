import { describe, expect, it } from 'vitest';
import { viaCorepack } from './corepack-bin';

describe('running the package manager the project pins', () => {
  it('goes through corepack for a pinned pnpm, so npm never reads the app devEngines', () => {
    expect(viaCorepack(['npx', '-y', 'pnpm@10.33.4', 'install', '--reporter=append-only'], true)).toEqual({ argv: ['corepack', 'pnpm', 'install', '--reporter=append-only'], env: { COREPACK_ENABLE_DOWNLOAD_PROMPT: '0' } });
  });

  it('goes through corepack for a pinned yarn classic and a pinned Berry', () => {
    expect(viaCorepack(['npx', '-y', 'yarn@1.22.22', 'run', 'dev'], true).argv).toEqual(['corepack', 'yarn', 'run', 'dev']);
    expect(viaCorepack(['npx', '-y', '-p', '@yarnpkg/cli-dist@4.5.1', 'yarn', 'install'], true).argv).toEqual(['corepack', 'yarn', 'install']);
  });

  it('keeps npx for a manager the project did not pin to a version', () => {
    for (const argv of [['npx', '-y', 'yarn@1', 'install'], ['npx', '-y', '-p', '@yarnpkg/cli-dist@latest', 'yarn', 'install']]) {
      expect(viaCorepack(argv, true)).toEqual({ argv, env: {} });
    }
  });

  it('keeps npx when corepack is not there, as on Node 25', () => {
    const argv = ['npx', '-y', 'pnpm@10.33.4', 'install'];

    expect(viaCorepack(argv, false)).toEqual({ argv, env: {} });
  });

  it('leaves npm, pnpm on the path and bun alone', () => {
    for (const argv of [['npm', 'install'], ['pnpm', 'install'], ['npx', '-y', 'bun@1.2.0', 'install']]) {
      expect(viaCorepack(argv, true)).toEqual({ argv, env: {} });
    }
  });
});
