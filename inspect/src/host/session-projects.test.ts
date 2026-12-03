import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToHost, type ApplyAsk, type HostMessage } from '../messages';
import { memoryAccountStore, type Account } from './account';
import type { PresenceBody, ProjectFacts } from '../../../packages/project-sync/src/sync';
import { memoryOnboardingStore } from './onboarding';
import type { Platform } from './platform';
import { inspectSession } from './session';

const MINUTE = 60_000;
const ACCOUNT: Account = { access_token: 't', refresh_token: 'r', expires_at: 9_999_999_999, user: { id: 'u1', email: 'a@b.co' } };
const ASK: ApplyAsk = { component: 'src/Card.tsx', usage: 'src/Home.tsx:4:3', set: { size: 3 }, remove: [] };

const servers: Server[] = [];

const launcher = () => {
  const dir = mkdtempSync(join(tmpdir(), 'launcher-'));
  writeFileSync(join(dir, 'bridge.js'), 'export {};');

  return dir;
};

async function appServer(): Promise<string> {
  const server = createServer((_req, res) => res.writeHead(200, { 'content-type': 'text/html' }).end('<html><head></head><body>hi</body></html>'));
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  return `http://127.0.0.1:${(server.address() as { port: number }).port}`;
}

function setup(signedIn: boolean) {
  const root = mkdtempSync(join(tmpdir(), 'feega-projects-'));
  mkdirSync(join(root, 'src'));
  writeFileSync(join(root, 'package.json'), JSON.stringify({ scripts: { dev: 'dev' }, devDependencies: { vite: '^5.0.0' } }));
  writeFileSync(join(root, 'src/Home.tsx'), "import Card from './Card';\n\nexport default () => (\n  <main>\n    <Card title=\"Hi\" />\n  </main>\n);\n");
  writeFileSync(join(root, 'src/Card.tsx'), 'export default function Card() { return <div />; }\n');

  const seen: ProjectFacts[] = [];
  const beats: PresenceBody[] = [];
  const account = memoryAccountStore();
  let deliver: (m: HostMessage) => unknown = () => undefined;
  const platform = {
    version: '1',
    launcher: launcher(),
    send: () => undefined,
    receive: (cb: (m: HostMessage) => unknown) => (deliver = cb),
    settings: () => ({}),
    stored: () => undefined,
    store: async () => undefined,
    log: () => undefined,
    notify: () => undefined,
    warn: async () => false,
    account,
    onboarding: memoryOnboardingStore(),
    watchFiles: () => ({ dispose: () => undefined }),
    projects: {
      projectSeen: async (facts: ProjectFacts) => (seen.push(facts), { id: 'p1' }),
      projectPresence: async (_id: string, body: PresenceBody) => void beats.push(body)
    }
  } as unknown as Platform;

  return { root, seen, beats, deliver: (m: HostMessage) => deliver(m), session: inspectSession(platform, root), signIn: () => account.write(ACCOUNT), signedIn };
}

const until = async (done: () => boolean) => {
  for (let tries = 0; tries < 300 && !done(); tries++) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

beforeEach(() => vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }));

afterEach(() => {
  vi.useRealTimers();
  servers.splice(0).forEach((server) => server.close());
});

describe('project sync in the session', () => {
  it('reports the project by name, never by path, once the app is up', async () => {
    const run = setup(true);
    await run.signIn();

    await run.session.attachUrl(await appServer());
    await until(() => run.beats.length === 1);
    run.session.stop();

    expect(run.seen).toHaveLength(1);
    expect(run.seen[0].name).toBe(basename(run.root));
    expect(JSON.stringify(run.seen)).not.toContain(tmpdir());
    expect(run.beats).toEqual([expect.objectContaining({ surface: 'local', edited: false })]);
  });

  it('beats every minute and marks the beat after a source write as edited', async () => {
    const run = setup(true);
    await run.signIn();
    await run.session.attachUrl(await appServer());
    await until(() => run.beats.length === 1);

    await run.deliver({ kind: ToHost.ApplyProps, ask: ASK });
    await vi.advanceTimersByTimeAsync(MINUTE);
    await until(() => run.beats.length === 2);
    await vi.advanceTimersByTimeAsync(MINUTE);
    await until(() => run.beats.length === 3);
    run.session.stop();

    expect(run.beats.map((beat) => beat.edited)).toEqual([false, true, false]);
  });

  it('stops beating when the session stops', async () => {
    const run = setup(true);
    await run.signIn();
    await run.session.attachUrl(await appServer());
    await until(() => run.beats.length === 1);

    run.session.stop();
    await vi.advanceTimersByTimeAsync(5 * MINUTE);

    expect(run.beats).toHaveLength(1);
  });

  it('sends nothing while signed out', async () => {
    const run = setup(false);

    await run.session.attachUrl(await appServer());
    await vi.advanceTimersByTimeAsync(3 * MINUTE);
    run.session.stop();

    expect(run.seen).toEqual([]);
    expect(run.beats).toEqual([]);
  });
});
