import { env } from '$env/dynamic/private';
import { installUrlOf } from '$lib/server/cloud-vm/github';
import { githubAppIdOf, githubAppRepo } from './github-repo';
import type { McpDeps } from './http';
import { dbOAuthStore } from './oauth-db';
import { dbLive, dbOrgIds, dbProjects } from './ports-db';

export function mcpDeps(): McpDeps {
  return {
    store: dbOAuthStore,
    now: Date.now,
    orgIdsOf: dbOrgIds,
    ports: {
      projects: dbProjects,
      live: dbLive,
      repo: githubAppRepo({ appId: githubAppIdOf(env), privateKey: env.GITHUB_APP_PRIVATE_KEY ?? '', installUrl: installUrlOf(env.GITHUB_APP_SLUG ?? '') })
    }
  };
}
