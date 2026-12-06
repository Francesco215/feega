import { describe, expect, it } from 'vitest';
import { DENIED_RANGES, networkPolicyOf } from './policy';

const TOKEN = 'ghs_secret';

type Rule = { transform?: { headers: Record<string, string> }[] };
type Policy = { allow: Record<string, Rule[]>; subnets: { deny: string[] } };

const policyOf = (githubToken: string | null) => networkPolicyOf({ githubToken }) as Policy;

describe('the sandbox network policy', () => {
  it('allows an arbitrary host, like a developer machine', () => {
    expect(policyOf(null).allow['*']).toEqual([]);
    expect(policyOf(TOKEN).allow['*']).toEqual([]);
  });

  it('brokers the GitHub token onto the GitHub hosts only', () => {
    const { allow } = policyOf(TOKEN);

    expect(allow['api.github.com'][0].transform?.[0].headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(allow['codeload.github.com'][0].transform?.[0].headers.Authorization).toBe(`Bearer ${TOKEN}`);

    const others = Object.entries(allow).filter(([host]) => host !== 'api.github.com' && host !== 'codeload.github.com');
    expect(others.length).toBeGreaterThan(0);
    for (const [, rules] of others) {
      expect(JSON.stringify(rules)).not.toContain(TOKEN);
    }
  });

  it('carries no token for a public repo', () => {
    expect(JSON.stringify(policyOf(null))).not.toContain('Bearer');
  });

  it('denies private, link-local, metadata and loopback ranges', () => {
    expect(policyOf(null).subnets.deny).toEqual(DENIED_RANGES);
    expect([...DENIED_RANGES].sort()).toEqual(
      ['169.254.0.0/16', '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '127.0.0.0/8'].sort()
    );
  });
});
