import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AskKind } from '../../../packages/share-protocol/src/ask';
import { AgentAsk, ToHost, ToView, type ChangeRow, type HostMessage, type ViewMessage } from '../messages';
import type { Platform } from './platform';
import { inspectSession } from './session';
import type { HostAnswers } from './share/host-answers';

async function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'feega-live-files-'));
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'package.json'), '{}');
  writeFileSync(join(dir, 'src/App.svelte'), '<h1>Hi</h1>\n');
  writeFileSync(join(dir, '.env'), 'SECRET=1\n');
  const sent: ViewMessage[] = [];
  let answers: HostAnswers | undefined;
  let handle: (message: HostMessage) => unknown = () => undefined;
  const platform = {
    version: '1',
    launcher: '',
    send: (message: ViewMessage) => void sent.push(message),
    receive: (h: typeof handle) => void (handle = h),
    settings: () => ({}),
    stored: () => undefined,
    store: async () => undefined,
    log: () => undefined,
    share: {
      editorUrl: async () => null,
      control: (hooks: { answers?: HostAnswers }) => ((answers = hooks.answers), { plan: async () => ({ shareOrg: false }) })
    }
  } as unknown as Platform;
  const session = inspectSession(platform, dir);
  await new Promise((resolve) => setTimeout(resolve, 50));
  const history = () => sent.flatMap((m) => (m.kind === ToView.History ? [m.changes] : [])).at(-1) as ChangeRow[];

  return { dir, session, sent, send: (message: HostMessage) => handle(message), ask: answers!, history, read: (path: string) => readFileSync(join(dir, path), 'utf8') };
}

describe('files of the open session, written by the MCP', () => {
  it('writes the file in the working tree and shows it in the changes list', async () => {
    const { session, ask, history, read } = await setup();

    const answer = await ask(AskKind.WriteFile, { path: 'src/App.svelte', content: '<h1>Hello</h1>\n' });

    expect(answer).toEqual({ text: 'written', png: null });
    expect(read('src/App.svelte')).toBe('<h1>Hello</h1>\n');
    expect(history()).toMatchObject([{ at: 'src/App.svelte', prop: 'agent', files: ['src/App.svelte'] }]);
    await session.stop();
  });

  it('tells the editor a remote agent wrote, and lets the user undo it', async () => {
    const { session, ask, send, sent, read } = await setup();

    await ask(AskKind.WriteFile, { path: 'src/App.svelte', content: '<h1>Hello</h1>\n' });

    expect(sent.filter((m) => m.kind === ToView.RemoteWrite)).toEqual([{ kind: ToView.RemoteWrite, path: 'src/App.svelte', agent: 'Claude (remote)' }]);
    await send({ kind: ToHost.Undo });
    expect(read('src/App.svelte')).toBe('<h1>Hi</h1>\n');
    await session.stop();
  });

  it('does not announce a refused write', async () => {
    const { session, ask, sent } = await setup();

    await ask(AskKind.WriteFile, { path: 'package.json', content: '{"scripts":{"postinstall":"x"}}' });

    expect(sent.filter((m) => m.kind === ToView.RemoteWrite)).toEqual([]);
    await session.stop();
  });

  it('reads the working copy, including what was just written', async () => {
    const { session, ask } = await setup();

    await ask(AskKind.WriteFile, { path: 'src/App.svelte', content: 'changed\n' });

    expect(await ask(AskKind.ReadFile, { path: 'src/App.svelte' })).toEqual({ text: 'changed\n', png: null });
    await session.stop();
  });

  it('says a file does not exist rather than inventing it', async () => {
    const { session, ask } = await setup();

    expect(await ask(AskKind.ReadFile, { path: 'src/Missing.svelte' })).toMatchObject({ text: null, error: expect.stringContaining('does not exist') });
    await session.stop();
  });

  it('refuses secrets and paths outside the project, and writes nothing', async () => {
    const { session, ask, read } = await setup();

    expect(await ask(AskKind.ReadFile, { path: '.env' })).toMatchObject({ text: null, error: expect.any(String) });
    expect(await ask(AskKind.WriteFile, { path: '.env', content: 'x' })).toMatchObject({ error: expect.any(String) });
    expect(await ask(AskKind.WriteFile, { path: '../escape.txt', content: 'x' })).toMatchObject({ error: expect.any(String) });
    expect(read('.env')).toBe('SECRET=1\n');
    await session.stop();
  });

  it('answers the browser editor, which cannot reach the relay itself', async () => {
    const { session, send, sent, read } = await setup();

    await send({ kind: ToHost.AgentFile, id: 5, ask: AgentAsk.Write, file: { path: 'src/App.svelte', content: 'from the phone\n' } });
    await send({ kind: ToHost.AgentFile, id: 6, ask: AgentAsk.Read, file: { path: 'src/App.svelte' } });
    await send({ kind: ToHost.AgentFile, id: 7, ask: AgentAsk.Read, file: { path: '.env' } });

    const replies = sent.filter((m) => m.kind === ToView.AgentFile);
    expect(read('src/App.svelte')).toBe('from the phone\n');
    expect(replies).toMatchObject([
      { id: 5, text: 'written', error: null },
      { id: 6, text: 'from the phone\n', error: null },
      { id: 7, text: null, error: expect.any(String) }
    ]);
    await session.stop();
  });
});
