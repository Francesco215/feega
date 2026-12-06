import { randomUUID } from 'node:crypto';
import { ASK_TIMEOUT_MS } from '../../../../packages/share-protocol/src/ask';
import { env } from '$env/dynamic/private';
import { cloudSecret, realtimeOf, roomJwtSecret } from '$lib/server/cloud-vm/config';
import { roomGate } from '$lib/server/cloud-vm/room-gate';
import { roomTokenMinter } from '$lib/server/cloud-vm/room-token';
import { installUrlOf } from '$lib/server/cloud-vm/github';
import { GITHUB_SETTINGS_PATH } from '$lib/github-account/status';
import { cloudAsker } from './cloud-ask';
import { realtimeJoin } from './cloud-line';
import { githubAppIdOf, githubAppRepo } from './github-repo';
import { liveOf } from './live';
import { Surface } from './ports';
import { relayAsker } from './relay-ask';
import { relayKey } from '$lib/server/cloud/relay-key';
import type { McpDeps } from './http';
import { githubVault } from '$lib/server/repos/github-connections';
import { dbOAuthStore } from './oauth-db';
import { cloudPortOf } from './cloud-port';
import { mcpSessionRow } from '$lib/server/telemetry/mcp-session';
import { dbSink } from '$lib/server/telemetry/usage-db';
import { dbCloudFacts, dbEditOrgIds, dbOrgIds, dbPlaces, dbProjects } from './ports-db';

const APP_ORIGIN = 'https://oh.feega.app';
const DEFAULT_RELAY = 'https://relay.feega.link';
const ANSWER_MARGIN_MS = 5000;

export function mcpDeps(): McpDeps {
  return {
    store: dbOAuthStore,
    now: Date.now,
    orgIdsOf: dbOrgIds,
    editOrgIdsOf: dbEditOrgIds,
    sessions: (source) => dbSink([mcpSessionRow(source)]),
    ports: {
      projects: dbProjects,
      cloud: cloudPortOf({ origin: APP_ORIGIN, factsOf: dbCloudFacts }),
      live: liveOf({
        places: dbPlaces,
        askers: {
          [Surface.Relay]: relayAsker({ secret: relayKey(), base: env.RELAY_HTTP_URL || DEFAULT_RELAY, send: fetch, now: Date.now }),
          [Surface.Cloud]: cloudAsker({
            join: (room) => realtimeJoin({ secret: cloudSecret(), realtime: realtimeOf(), mint: roomTokenMinter(roomJwtSecret()), gate: roomGate, now: Date.now })(room),
            newId: randomUUID,
            timeoutMs: ASK_TIMEOUT_MS + ANSWER_MARGIN_MS
          })
        }
      }),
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
