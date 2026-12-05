import type { NetworkPolicy } from '@vercel/sandbox';

export enum Host {
  Npm = 'registry.npmjs.org',
  GitHubApi = 'api.github.com',
  GitHubCode = 'codeload.github.com',
  Relay = 'relay.feega.link'
}

export const ALLOWED_HOSTS: readonly Host[] = [Host.Npm, Host.GitHubApi, Host.GitHubCode, Host.Relay];

const BROKERED: ReadonlySet<Host> = new Set([Host.GitHubApi, Host.GitHubCode]);

function rulesOf(host: Host, githubToken: string | null): unknown[] {
  if (!githubToken || !BROKERED.has(host)) {
    return [];
  }

  return [{ transform: [{ headers: { Authorization: `Bearer ${githubToken}` } }] }];
}

export function networkPolicyOf({ githubToken }: { githubToken: string | null }): NetworkPolicy {
  const allow = Object.fromEntries(ALLOWED_HOSTS.map((host) => [host, rulesOf(host, githubToken)]));

  return { allow } as NetworkPolicy;
}
