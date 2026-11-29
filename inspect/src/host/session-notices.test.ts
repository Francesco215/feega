import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ToHost, ToView, type HostMessage, type ViewMessage } from '../messages';
import type { Platform } from './platform';
import { inspectSession } from './session';
import { EmailAsk, memoryNoticeStore } from './whats-new';

const UPDATE_HOW = 'Run npx feega@latest';

function setup() {
  const sent: ViewMessage[] = [];
  const subscribed: string[] = [];
  let handle: (m: HostMessage) => unknown = () => undefined;
  const store = memoryNoticeStore({ seen: '0.2.0' });
  const platform = {
    version: '0.3.0',
    launcher: '',
    send: (m: ViewMessage) => sent.push(m),
    receive: (h: typeof handle) => void (handle = h),
    settings: () => ({}),
    stored: () => undefined,
    store: async () => undefined,
    log: () => undefined,
    account: { read: async () => null, write: async () => undefined, clear: async () => undefined },
    onboarding: { read: async () => 'seen', markSeen: async () => undefined },
    notices: { store, entries: () => [{ date: '2026-11-29', title: 'Editor fixes', items: [] }], fetchLatest: async () => '0.4.0', updateHow: UPDATE_HOW, subscribe: async (email: string) => void subscribed.push(email) }
  } as unknown as Platform;
  inspectSession(platform, mkdtempSync(join(tmpdir(), 'feega-notices-')));
  const until = async (check: () => boolean) => {
    for (let i = 0; i < 200 && !check(); i++) {
      await new Promise((r) => setTimeout(r, 5));
    }
  };
  return { sent, store, subscribed, send: (m: HostMessage) => handle(m), until };
}

const notices = (sent: ViewMessage[]) => sent.filter((m) => m.kind === ToView.Notices) as Extract<ViewMessage, { kind: ToView.Notices }>[];

describe('notices in the session', () => {
  it('ready sends what is new, the newer version and how to update', async () => {
    const t = setup();
    t.send({ kind: ToHost.Ready });
    await t.until(() => notices(t.sent).length > 0);

    expect(notices(t.sent)[0]).toMatchObject({ notices: { whatsNew: { version: '0.3.0', highlights: ['Editor fixes'] }, update: '0.4.0', askEmail: true }, updateHow: UPDATE_HOW });
  });

  it('an email answer subscribes it and is never asked again', async () => {
    const t = setup();
    t.send({ kind: ToHost.EmailAnswer, email: 'a@b.co' });
    await t.until(() => t.subscribed.length > 0);
    await t.until(() => false);

    expect(t.subscribed).toEqual(['a@b.co']);
    expect((await t.store.read()).email).toBe(EmailAsk.Done);
  });

  it('a dismissed email prompt is remembered without subscribing', async () => {
    const t = setup();
    t.send({ kind: ToHost.EmailAnswer, email: null });
    await t.until(() => false);

    expect(t.subscribed).toEqual([]);
    expect((await t.store.read()).email).toBe(EmailAsk.Done);
  });
});
