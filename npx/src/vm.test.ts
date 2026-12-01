import { describe, expect, it } from 'vitest';
import { ServerReach, ServerState, ToView, type ViewMessage } from '../../inspect/src/messages';
import { SocketOrigin } from '../../inspect/src/host/editor-server';
import type { Platform } from '../../inspect/src/host/platform';
import { Onboarding, TabRow } from '../../inspect/src/messages';
import { editorWiring, HostMode, hostModeOf, previewedTransport } from './vm';

const app = (url: string) => ({ kind: ToView.App, url, project: 'p', styling: {}, prefs: null, breakpoints: [], themes: [], scales: null }) as unknown as ViewMessage;

describe('hostModeOf', () => {
  it('runs locally unless FEEGA_VM_PREVIEW names the preview address', () => {
    expect(hostModeOf({})).toEqual({ mode: HostMode.Local });
    expect(hostModeOf({ FEEGA_VM_PREVIEW: 'http://localhost:4700/preview/{port}/' })).toEqual({ mode: HostMode.BrowserVm, preview: 'http://localhost:4700/preview/{port}/' });
  });
});

describe('previewedTransport', () => {
  it('shows the app through the VM preview address of its port, under the Cloud bar alone', () => {
    const sent: ViewMessage[] = [];
    const transport = previewedTransport({ send: (m) => sent.push(m), receive: () => undefined }, 'http://localhost:4700/preview/{port}/');

    transport.send(app('http://127.0.0.1:32769/'));

    expect(sent).toEqual([{ ...app('http://localhost:4700/preview/32769/'), tabRow: TabRow.Hidden }]);
  });

  it('passes every other message as it is', () => {
    const sent: ViewMessage[] = [];
    const status = { kind: ToView.Status, text: 'hi' } as ViewMessage;
    const transport = previewedTransport({ send: (m) => sent.push(m), receive: () => undefined }, 'x/{port}/');

    transport.send(status);

    expect(sent).toEqual([status]);
  });
});

describe('editorWiring', () => {
  it('keeps the socket to its own page and the app address on this machine', () => {
    const wiring = editorWiring({ mode: HostMode.Local });
    const sent: ViewMessage[] = [];

    wiring.transport({ send: (m) => sent.push(m), receive: () => undefined }).send(app('http://127.0.0.1:5173/'));

    expect(wiring.origin).toBe(SocketOrigin.Own);
    expect(sent).toEqual([app('http://127.0.0.1:5173/')]);
  });

  it('takes the tunneled socket and shows the app through the preview in a browser VM', () => {
    const wiring = editorWiring({ mode: HostMode.BrowserVm, preview: 'http://localhost:4700/preview/{port}/' });
    const sent: ViewMessage[] = [];

    wiring.transport({ send: (m) => sent.push(m), receive: () => undefined }).send(app('http://127.0.0.1:5173/'));

    expect(wiring.origin).toBe(SocketOrigin.Tunneled);
    expect(sent).toEqual([{ ...app('http://localhost:4700/preview/5173/'), tabRow: TabRow.Hidden }]);
  });
});

describe('editorWiring platform', () => {
  const notices = { store: { read: async () => ({}), write: async () => undefined }, entries: () => [] };
  const platform = { notices } as unknown as Platform;

  it('keeps the update notice and the updates subscription on this machine', () => {
    expect(editorWiring({ mode: HostMode.Local }).platform(platform).notices).toBe(notices);
  });

  it('drops them in a browser VM, so nothing calls the Feega backend', () => {
    expect(editorWiring({ mode: HostMode.BrowserVm, preview: 'x/{port}/' }).platform(platform).notices).toBeUndefined();
  });

  it('shows the dev server output in the editor in a browser VM, which has no terminal', async () => {
    const sent: ViewMessage[] = [];
    const vm = editorWiring({ mode: HostMode.BrowserVm, preview: 'x/{port}/' }).platform({ notices, send: async (m: ViewMessage) => void sent.push(m), log: () => undefined, showLogs: () => undefined } as unknown as Platform);

    vm.log('vite v6.4.3 starting\n');
    vm.log('\x1b[31mfailed to load config\x1b[39m');
    await vm.showLogs();

    expect(sent).toEqual([{ kind: ToView.Logs, text: 'vite v6.4.3 starting\nfailed to load config' }]);
  });
});

describe('editorWiring server reach', () => {
  const server = { kind: ToView.Server, state: ServerState.Stopped } as ViewMessage;

  it('tells the editor a browser VM server can only be launched, never attached', () => {
    const sent: ViewMessage[] = [];

    editorWiring({ mode: HostMode.BrowserVm, preview: 'x/{port}/' }).transport({ send: (m) => sent.push(m), receive: () => undefined }).send(server);

    expect(sent).toEqual([{ ...server, reach: ServerReach.LaunchOnly }]);
  });
});

describe('editorWiring onboarding', () => {
  const onboarding = { read: async () => Onboarding.Pending, markSeen: async () => undefined };
  const platform = { onboarding } as unknown as Platform;

  it('keeps the editor onboarding on this machine', () => {
    expect(editorWiring({ mode: HostMode.Local }).platform(platform).onboarding).toBe(onboarding);
  });

  it('treats it as seen in a browser VM, where Cloud already onboarded the user', async () => {
    expect(await editorWiring({ mode: HostMode.BrowserVm, preview: 'x/{port}/' }).platform(platform).onboarding.read()).toBe(Onboarding.Seen);
  });
});
