import { describe, expect, it } from 'vitest';
import { guardedPath } from './file-path';

describe('guardedPath', () => {
  it.each(['src/App.svelte', 'a.txt', './src/a.ts', 'src//a.ts', 'src\\a.ts', '.envrc.md', 'src/.gitignore'])('accepts %s', (path) => {
    expect(guardedPath(path)).toMatchObject({ ok: true });
  });

  it('normalises to a clean relative path', () => {
    expect(guardedPath('./src//a.ts')).toEqual({ ok: true, path: 'src/a.ts' });
    expect(guardedPath('src\\a.ts')).toEqual({ ok: true, path: 'src/a.ts' });
  });

  it.each(['', '   ', '/etc/passwd', 'C:\\x', '../x', 'src/../../x', 'src/..', 'a\0b'])('refuses outside the project: %j', (path) => {
    expect(guardedPath(path)).toMatchObject({ ok: false });
  });

  it.each(['.env', '.env.local', 'app/.env.production', '.git/config', 'sub/.git/hooks/x', 'app/.git'])('refuses secrets and git internals: %s', (path) => {
    expect(guardedPath(path)).toMatchObject({ ok: false });
  });

  it('refuses a non string', () => {
    expect(guardedPath(undefined)).toMatchObject({ ok: false });
  });
});
