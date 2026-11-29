import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ToHost, ToView, type HostMessage, type ViewMessage } from '../messages';
import { nodePlatform } from './node-platform';
import { inspectSession } from './session';

const servers: Server[] = [];

afterEach(() => servers.splice(0).forEach((server) => server.close()));

async function appWithEntries(entries: object[]): Promise<string> {
  const server = createServer((req, res) => {
    const isEntries = req.url?.startsWith('/__feega/route-entries');
    res.writeHead(200, { 'content-type': isEntries ? 'application/json' : 'text/html' }).end(isEntries ? JSON.stringify({ entries, reasons: [] }) : '<html><head></head><body></body></html>');
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  return `http://127.0.0.1:${(server.address() as { port: number }).port}`;
}

function workspace(): string {
  const root = mkdtempSync(join(tmpdir(), 'feega-slugs-'));
  const files = {
    'package.json': JSON.stringify({ scripts: { dev: 'vite dev' }, devDependencies: { vite: '^7.0.0', '@sveltejs/kit': '^2.0.0' } }),
    'src/routes/quiz/[slug]/+page.svelte': '',
    'src/routes/quiz/[slug]/+page.server.ts': 'export const entries = () => [];'
  };
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }

  return root;
}

const launcher = () => {
  const dir = mkdtempSync(join(tmpdir(), 'launcher-'));
  writeFileSync(join(dir, 'bridge.js'), 'export {};');

  return dir;
};

describe('slugs of dynamic pages', () => {
  it('shows the generated slugs when the dev server comes up after the Pages tab was opened', async () => {
    const sent: ViewMessage[] = [];
    let deliver: (m: HostMessage) => unknown = () => undefined;
    const transport = { send: (m: ViewMessage) => sent.push(m), receive: (handler: (m: HostMessage) => unknown) => (deliver = handler) };
    const platform = nodePlatform({ root: mkdtempSync(join(tmpdir(), 'feega-state-')), launcher: launcher(), version: '1', transport, print: () => undefined, launch: async () => false });
    const session = inspectSession(platform, workspace());

    await deliver({ kind: ToHost.Routes });
    await session.attachUrl(await appWithEntries([{ slug: 'identita-di-genere' }]));

    await expect
      .poll(() => sent.filter((m) => m.kind === ToView.Routes).flatMap((m) => (m as Extract<ViewMessage, { kind: ToView.Routes }>).routes).flatMap((r) => r.sourced ?? []))
      .toContain('/quiz/identita-di-genere');
    session.stop();
  });
});
