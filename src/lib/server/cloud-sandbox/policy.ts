import type { NetworkPolicy } from '@vercel/sandbox';

export enum Host {
  Npm = 'registry.npmjs.org',
  GitHubApi = 'api.github.com',
  GitHubCode = 'codeload.github.com',
  Relay = 'relay.feega.link',
  Jsdelivr = 'cdn.jsdelivr.net',
  Unpkg = 'unpkg.com',
  Esm = 'esm.sh',
  YarnRegistry = 'registry.yarnpkg.com',
  YarnRepo = 'repo.yarnpkg.com',
  NpmMirror = 'registry.npmmirror.com',
  FontsApi = 'fonts.googleapis.com',
  FontsStatic = 'fonts.gstatic.com',
  GitHubObjects = 'objects.githubusercontent.com',
  GitHubRaw = 'raw.githubusercontent.com',
  GitHub = 'github.com',
  Prisma = 'binaries.prisma.sh',
  NodeDist = 'nodejs.org'
}

export const ALLOWED_HOSTS: readonly Host[] = Object.values(Host);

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
