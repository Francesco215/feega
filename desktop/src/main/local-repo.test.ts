import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoOfDir } from './local-repo';

const fresh = () => mkdtempSync(join(tmpdir(), 'feega-repo-'));

const withConfig = (config: string) => {
  const dir = fresh();
  mkdirSync(join(dir, '.git'));
  writeFileSync(join(dir, '.git', 'config'), config);
  return dir;
};

describe('repoOfDir', () => {
  it('reads owner/name from the origin remote', () => {
    const dir = withConfig('[core]\n\tbare = false\n[remote "upstream"]\n\turl = https://github.com/other/fork.git\n[remote "origin"]\n\turl = git@github.com:Acme/shop.git\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n');

    expect(repoOfDir(dir)).toBe('acme/shop');
  });

  it('is null without a repository or a remote', () => {
    expect(repoOfDir(fresh())).toBeNull();
    expect(repoOfDir(withConfig('[core]\n\tbare = false\n'))).toBeNull();
  });
});
