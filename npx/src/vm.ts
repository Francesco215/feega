import { Onboarding, TabRow, ToView } from '../../inspect/src/messages';
import type { Platform, Transport } from '../../inspect/src/host/platform';
import { SocketOrigin } from '../../inspect/src/host/editor-server';

const VM_PREVIEW_ENV = 'FEEGA_VM_PREVIEW';
const PORT_SLOT = '{port}';

export enum HostMode {
  Local = 'local',
  BrowserVm = 'browser-vm'
}

export type Host = { mode: HostMode.Local } | { mode: HostMode.BrowserVm; preview: string };

export function hostModeOf(env: NodeJS.ProcessEnv): Host {
  const preview = env[VM_PREVIEW_ENV];

  return preview ? { mode: HostMode.BrowserVm, preview } : { mode: HostMode.Local };
}

export const previewedTransport = (transport: Transport, preview: string): Transport => ({
  ...transport,
  send: (message) => transport.send(message.kind === ToView.App ? { ...message, url: preview.replace(PORT_SLOT, new URL(message.url).port), tabRow: TabRow.Hidden } : message)
});

export type EditorWiring = { origin: SocketOrigin; transport: (transport: Transport) => Transport; platform: (platform: Platform) => Platform };

const onboarded = { read: async () => Onboarding.Seen, markSeen: async () => undefined };

const cloudHosted = ({ notices: _, ...platform }: Platform): Platform => ({ ...platform, onboarding: onboarded });

export function editorWiring(host: Host): EditorWiring {
  if (host.mode === HostMode.Local) {
    return { origin: SocketOrigin.Own, transport: (transport) => transport, platform: (platform) => platform };
  }

  return { origin: SocketOrigin.Tunneled, transport: (transport) => previewedTransport(transport, host.preview), platform: cloudHosted };
}
