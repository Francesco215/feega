import { github, keeperOf } from '$lib/server/cloud-vm/github';
import { cloudSecret, githubApp } from '$lib/server/cloud-vm/config';
import { heldGrantOf, keepRenewed, type Vault } from '$lib/server/github-account/account';
import { githubVault } from '$lib/server/repos/github-connections';
import { ACCESS_TTL_MS, Access, cachedAccess, type RepoAccess } from './repo-proof';

type Options = {
  vault: Pick<Vault, 'sealedGrantOf' | 'renew'>;
  secret: string;
  app: { clientId: string; secret: string } | null;
  send?: typeof fetch;
  now?: () => number;
};

const REPO_NAME = /^[\w.-]+\/[\w.-]+$/;

export function githubRepoAccess({ vault, secret, app, send = fetch, now = Date.now }: Options): RepoAccess {
  return async (userId, repo) => {
    if (!app || !REPO_NAME.test(repo)) {
      return Access.None;
    }

    const held = await heldGrantOf({ cookie: undefined, secret, userId, vault });
    if (!held) {
      return Access.None;
    }

    const onRenew = (grant: typeof held.grant) => void keepRenewed({ vault, secret, held, grant }).catch((error) => console.error('github grant not kept', error));
    const hub = github(keeperOf({ grant: held.grant, app, send, now, onRenew }), { send });
    const permissions = await hub.permissionsOf(repo);
    if (!permissions) {
      return Access.None;
    }

    return permissions.push ? Access.Push : Access.Read;
  };
}

let live: RepoAccess | null = null;

export function liveRepoAccess(): RepoAccess {
  live ??= cachedAccess(githubRepoAccess({ vault: githubVault(), secret: cloudSecret(), app: githubApp() }), { ttlMs: ACCESS_TTL_MS, now: Date.now });

  return live;
}
