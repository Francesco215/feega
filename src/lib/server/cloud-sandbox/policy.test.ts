import { describe, expect, it } from 'vitest';
import { ALLOWED_HOSTS, networkPolicyOf } from './policy';

const TOKEN = 'ghs_secret';

type Allow = Record<string, { transform?: { headers: Record<string, string> }[] }[]>;

const allowOf = (githubToken: string | null) => (networkPolicyOf({ githubToken }) as { allow: Allow }).allow;

describe('the sandbox network policy', () => {
  it('allows the hosts a dev server fetches from, and nothing else', () => {
    expect(Object.keys(allowOf(TOKEN)).sort()).toEqual([...ALLOWED_HOSTS].sort());
    expect([...ALLOWED_HOSTS].sort()).toEqual(
      [
        'registry.npmjs.org',
        'api.github.com',
        'codeload.github.com',
        'relay.feega.link',
        'cdn.jsdelivr.net',
        'unpkg.com',
        'esm.sh',
        'registry.yarnpkg.com',
        'repo.yarnpkg.com',
        'registry.npmmirror.com',
        'fonts.googleapis.com',
        'fonts.gstatic.com',
        'objects.githubusercontent.com',
        'raw.githubusercontent.com',
        'github.com',
        'binaries.prisma.sh',
        'nodejs.org'
      ].sort()
    );
  });

  it('lets a dev server load plugins from jsdelivr, the way Paraglide does', () => {
    expect(allowOf(null)['cdn.jsdelivr.net']).toBeDefined();
  });

  it('never allows everything: no wildcard host, never allow-all', () => {
    expect(networkPolicyOf({ githubToken: null })).not.toBe('allow-all');
    expect(Object.keys(allowOf(null)).some((host) => host.includes('*'))).toBe(false);
  });

  it('brokers the GitHub token onto the GitHub hosts only', () => {
    const allow = allowOf(TOKEN);

    expect(allow['api.github.com'][0].transform?.[0].headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(allow['codeload.github.com'][0].transform?.[0].headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(JSON.stringify(allow['registry.npmjs.org'])).not.toContain(TOKEN);
    expect(JSON.stringify(allow['relay.feega.link'])).not.toContain(TOKEN);
    expect(JSON.stringify(allow['cdn.jsdelivr.net'])).not.toContain(TOKEN);
    expect(JSON.stringify(allow['github.com'])).not.toContain(TOKEN);
  });

  it('carries no token for a public repo', () => {
    expect(JSON.stringify(allowOf(null))).not.toContain('Bearer');
  });
});
