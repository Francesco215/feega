import type { NetworkPolicy } from '@vercel/sandbox';

const ANY_HOST = '*';

const BROKERED_HOSTS: readonly string[] = ['api.github.com', 'codeload.github.com'];

export const DENIED_RANGES: readonly string[] = [
  '169.254.0.0/16',
  '10.0.0.0/8',
  '172.16.0.0/12',
  '192.168.0.0/16',
  '127.0.0.0/8'
];

function brokered(githubToken: string | null): Record<string, unknown[]> {
  if (!githubToken) {
    return {};
  }

  const rules = [{ transform: [{ headers: { Authorization: `Bearer ${githubToken}` } }] }];

  return Object.fromEntries(BROKERED_HOSTS.map((host) => [host, rules]));
}

export function networkPolicyOf({ githubToken }: { githubToken: string | null }): NetworkPolicy {
  const allow = { [ANY_HOST]: [], ...brokered(githubToken) };

  return { allow, subnets: { deny: [...DENIED_RANGES] } } as NetworkPolicy;
}
