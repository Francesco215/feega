import { env } from '$env/dynamic/private';
import { installUrlOf } from '$lib/server/cloud-vm/github';
import { GITHUB_SETTINGS_PATH } from '$lib/github-account/status';
import { githubAppIdOf, githubAppRepo } from './github-repo';
import type { McpDeps } from './http';
import { githubVault } from '$lib/server/repos/github-connections';
import { dbOAuthStore } from './oauth-db';
import { dbLive, dbOrgIds, dbProjects } from './ports-db';

const APP_ORIGIN = 'https://oh.feega.app';

export function mcpDeps(): McpDeps {
  return {
    store: dbOAuthStore,
    now: Date.now,
    orgIdsOf: dbOrgIds,
    ports: {
      projects: dbProjects,
      live: dbLive,
      repo: githubAppRepo({
        appId: githubAppIdOf(env),
        privateKey: env.GITHUB_APP_PRIVATE_KEY ?? '',
        installUrl: installUrlOf(env.GITHUB_APP_SLUG ?? ''),
        settingsUrl: `${APP_ORIGIN}${GITHUB_SETTINGS_PATH}`,
        installationsOf: (userId) => githubVault().installationIdsOf(userId)
      })
    }
  };
}
