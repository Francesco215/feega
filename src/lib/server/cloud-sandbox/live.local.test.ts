import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { SOCKET_PATH } from '../../../../inspect/src/messages';
import { fakeDb } from '$lib/server/cloud/testing/fake-db';
import { newSid } from '$lib/server/cloud/sid';
import { signToken } from '$lib/server/cloud/token';
import { sandboxStore } from './ledger-db';
import { realSdk } from './sdk';
import { vercelProvider } from './vercel-provider';
import { nameOf, openSandbox, activity, statusOf, stopSandbox, type Deps } from './service';
import { SandboxState } from './states';
import { Outcome } from './service';

const LIVE = process.env.SANDBOX_LIVE === '1';
const SCRATCH = process.env.SANDBOX_SCRATCH ?? '';
const ORG = '11111111-1111-4111-8111-111111111111';
const PROJECT = '33333333-3333-4333-8333-333333333333';
const REPO = 'andreabuttarelli/latina-nerd-festival';
const SHA = '613f9cc3a9a7749a40f1c345ad1eca1c0da51878';
const VISITOR_BASE = process.env.SANDBOX_VISITOR_BASE ?? 'feega.link';
const AUTH_PATH = '/__feega/auth';

const log = (...parts: unknown[]) => console.log('[live]', new Date().toISOString().slice(11, 19), ...parts);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function envValue(path: string, key: string): string {
  const line = readFileSync(path, 'utf8').split('\n').find((one) => one.startsWith(`${key}=`));

  return (line ?? '').slice(key.length + 1).replace(/^["']|["']$/g, '');
}

async function visitor(sid: string, secret: string, userId: string, name: string) {
  const token = await signToken({ sid, role: 'editor', sub: userId, org: ORG, name, exp: Math.floor(Date.now() / 1000) + 1800 }, secret);
  const origin = `https://${sid}.${VISITOR_BASE}`;
  const auth = await fetch(`${origin}${AUTH_PATH}?token=${token}&next=/`, { redirect: 'manual' });
  const cookie = (auth.headers.get('set-cookie') ?? '').split(';')[0];
  log(userId, 'auth status', auth.status, 'cookie', Boolean(cookie));
  const page = await fetch(`${origin}/`, { headers: { cookie } });
  const html = await page.text();
  log(userId, 'editor page through the relay', page.status, html.length, 'bytes', html.includes('panel.js'));

  const kinds: string[] = [];
  const peers: string[][] = [];
  const socket = new WebSocket(`wss://${sid}.${VISITOR_BASE}${SOCKET_PATH}`, { headers: { cookie, origin } });
  socket.on('message', (data) => {
    try {
      const message = JSON.parse(String(data)) as { kind: string; peers?: { userId: string }[] };
      kinds.push(message.kind);
      if (message.peers) {
        peers.push(message.peers.map((peer) => peer.userId));
      }
    } catch {
      kinds.push('binary');
    }
  });
  await new Promise<void>((resolve, reject) => socket.once('open', () => resolve()).once('error', reject));

  return { socket, kinds, peers, page: { status: page.status, panel: html.includes('panel.js') } };
}

describe.skipIf(!LIVE)('a real sandbox through the relay', () => {
  it(
    'opens, hosts two visitors, extends, sleeps, wakes and cleans up',
    async () => {
      const cli = JSON.parse(readFileSync(`${process.env.HOME}/Library/Application Support/com.vercel.cli/auth.json`, 'utf8')) as { token: string };
      const credentials = { token: cli.token, teamId: 'team_wWk9EtwETritPiiIdh0CHqua', projectId: 'prj_2XbPjehleZ9ulUYweIMKtmcjzOHC' };
      const secret = envValue('/Users/andreabuttarelli/Documents/GitHub/dazero/.env', 'RELAY_SIGNING_SECRET');
      const provider = vercelProvider({ sdk: realSdk(credentials), credentials, region: 'fra1' });
      const store = sandboxStore(fakeDb({}, { unique: { cloud_sandboxes: ['project_id'], cloud_sandbox_sessions: ['provider_session_id'] } }));
      const sid = newSid();
      const name = nameOf(ORG, PROJECT);
      const deps: Deps = {
        provider,
        store,
        env: { SANDBOX_ORG_IDS: ORG, VERCEL_SANDBOX_TOKEN: 'x', VERCEL_SANDBOX_TEAM_ID: 'x', VERCEL_SANDBOX_PROJECT_ID: 'x', SANDBOX_DAILY_CAP_USD: '1', SANDBOX_MONTHLY_CAP_USD: '1' },
        nowMs: Date.now,
        host: { spec: 'feega@local', bytes: readFileSync(`${SCRATCH}/feega-0.3.0.tgz`) },
        region: 'fra1',
        shares: {
          fresh: async () => null,
          session: async () => ({ sid, url: `https://${sid}.${VISITOR_BASE}`, expiresAtMs: Date.now() + 3_600_000 }),
          start: async () => ({ sid, url: `https://${sid}.${VISITOR_BASE}`, expiresAtMs: Date.now() + 3_600_000 }),
          touch: async () => undefined,
          hostToken: ({ sid: id, orgId, hostId, expMs }) => signToken({ sid: id, role: 'host', sub: hostId, org: orgId, exp: Math.floor(expMs / 1000) }, secret)
        }
      };
      const input = { userId: 'test-user', orgId: ORG, project: { id: PROJECT, name: 'latina-nerd-festival', repo: REPO }, sha: SHA, githubToken: null };
      const sockets: WebSocket[] = [];

      try {
        const t0 = Date.now();
        log('open', await openSandbox(deps, input));

        let status = await statusOf(deps, { projectId: PROJECT });
        while (status.state !== SandboxState.Running && Date.now() - t0 < 10 * 60_000) {
          await sleep(10_000);
          status = await statusOf(deps, { projectId: PROJECT });
          const tail = await provider.run(name, { cmd: 'sh', args: ['-c', 'cat /vercel/.feega-stage; tail -n 3 /vercel/feega.log 2>/dev/null | cut -c1-200'] }).catch(() => null);
          log('status', status.state, tail?.stdout.replace(/\n/g, ' | '));
        }
        log('running after', Math.round((Date.now() - t0) / 1000), 's');
        expect(status.state).toBe(SandboxState.Running);

        await sleep(20_000);
        const hostLog = await provider.run(name, { cmd: 'bash', args: ['-c', 'grep -v "^    at " /vercel/feega.log | tail -n 25 | cut -c1-180'] });
        log('host log', hostLog.stdout);
        const ada = await visitor(sid, secret, 'ada', 'Ada');
        const bo = await visitor(sid, secret, 'bo', 'Bo');
        sockets.push(ada.socket, bo.socket);
        await sleep(8000);
        log('ada kinds', [...new Set(ada.kinds)], 'peers seen', JSON.stringify(ada.peers.at(-1)));
        log('bo kinds', [...new Set(bo.kinds)], 'peers seen', JSON.stringify(bo.peers.at(-1)));
        expect(ada.page.status).toBe(200);
        expect(ada.peers.flat()).toContain('bo');
        expect(bo.peers.flat()).toContain('ada');

        await sleep(65_000);
        const before = (await store.byProject(PROJECT))!.deadlineAtMs;
        log('activity', await activity(deps, { projectId: PROJECT, userId: 'test-user' }));
        const after = (await store.byProject(PROJECT))!.deadlineAtMs;
        log('deadline moved by s', Math.round(((after ?? 0) - (before ?? 0)) / 1000), 'provider', (await provider.view(name)).state);
        expect((after ?? 0) > (before ?? 0)).toBe(true);

        sockets.forEach((socket) => socket.close());
        const s0 = Date.now();
        await stopSandbox(deps, (await store.byProject(PROJECT))!);
        log('stopped in ms', Date.now() - s0, 'state', (await store.byProject(PROJECT))!.state, 'snapshot bytes', (await store.byProject(PROJECT))!.snapshotBytes);
        expect((await provider.view(name)).state).toBe('stopped');

        const w0 = Date.now();
        const woke = await openSandbox(deps, { ...input, sha: null });
        log('wake', woke, 'in ms', Date.now() - w0);
        expect(woke.outcome).toBe(Outcome.Waking);
        let up = await statusOf(deps, { projectId: PROJECT });
        while (up.state !== SandboxState.Running && Date.now() - w0 < 3 * 60_000) {
          await sleep(3000);
          up = await statusOf(deps, { projectId: PROJECT });
        }
        log('running again after ms', Date.now() - w0, up.state, 'same sid', up.sid === sid);
        expect(up.state).toBe(SandboxState.Running);
        expect(up.sid).toBe(sid);

        await sleep(3000);
        const again = await visitor(sid, secret, 'ada', 'Ada');
        sockets.push(again.socket);
        await sleep(5000);
        log('after resume ada kinds', [...new Set(again.kinds)], 'page', again.page);
        expect(again.page.status).toBe(200);
      } finally {
        sockets.forEach((socket) => socket.close());
        const row = await store.byProject(PROJECT);
        row && (await stopSandbox(deps, row).catch((error) => log('stop failed', String(error))));
        const sessions = await store.sessionsSince(ORG, 0);
        log('ledger', JSON.stringify(sessions.map((one) => ({ ms: one.durationMs, cpu: one.activeCpuMs, micros: one.costMicros, worst: one.costIsWorstCase }))));
        await provider.remove(name).catch((error) => log('remove failed', String(error)));
        log('after remove', (await provider.view(name)).state);
      }
    },
    25 * 60_000
  );
});
