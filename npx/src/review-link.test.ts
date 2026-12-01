import { describe, expect, it } from 'vitest';
import { LinkMode } from '../../inspect/src/host/review-link';
import { printReviewLink } from './review-link';

const ANSWERS: Record<string, string> = { 'remote get-url origin': 'git@github.com:ada/site.git', 'rev-parse --abbrev-ref HEAD': 'feat/hero' };

const git = async (args: string[]) => ANSWERS[args.join(' ')] ?? Promise.reject(new Error('no upstream'));

function run(mode: LinkMode, session: Record<string, unknown> | null = null) {
  const said: string[] = [];
  const done = printReviewLink({ mode, cwd: '/w/site', base: 'http://localhost:4700', git, session: async () => session, say: (line) => said.push(line) });
  return done.then((code) => ({ code, said }));
}

describe('npx feega review-link', () => {
  it('prints the link and the push to run first, never pushing', async () => {
    expect(await run(LinkMode.Branch)).toEqual({
      code: 0,
      said: ['http://localhost:4700/app/cloud/open?repo=ada%2Fsite&ref=feat%2Fhero', 'feega: The branch feat/hero is not on GitHub yet: run git push -u origin feat/hero']
    });
  });

  it('prints the live room with --live', async () => {
    const { said } = await run(LinkMode.Live, { mode: 'cloud', repo: 'ada/site', ref: 'main', room: 'abc' });

    expect(said).toEqual(['http://localhost:4700/app/cloud/open?repo=ada%2Fsite&ref=main&room=abc']);
  });

  it('fails when --live has no session', async () => {
    const { code, said } = await run(LinkMode.Live);

    expect(code).toBe(1);
    expect(said[0]).toMatch(/^feega: no live Feega Cloud session/);
  });
});
