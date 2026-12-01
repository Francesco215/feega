import { Onboarding, ServerReach, TabRow, ToView, type ViewMessage } from '../../inspect/src/messages';
import type { Platform, Transport } from '../../inspect/src/host/platform';
import { SocketOrigin } from '../../inspect/src/host/editor-server';
import { plain } from '../../inspect/src/host/dev-output';

const VM_PREVIEW_ENV = 'FEEGA_VM_PREVIEW';
const PORT_SLOT = '{port}';
const LOG_LINES = 400;

export enum HostMode {
  Local = 'local',
  BrowserVm = 'browser-vm'
}

export type Host = { mode: HostMode.Local } | { mode: HostMode.BrowserVm; preview: string };

export function hostModeOf(env: NodeJS.ProcessEnv): Host {
  const preview = env[VM_PREVIEW_ENV];

  return preview ? { mode: HostMode.BrowserVm, preview } : { mode: HostMode.Local };
}

function previewed(message: ViewMessage, preview: string): ViewMessage {
  if (message.kind === ToView.App) {
    return { ...message, url: preview.replace(PORT_SLOT, new URL(message.url).port), tabRow: TabRow.Hidden };
  }
  if (message.kind === ToView.Server) {
    return { ...message, reach: ServerReach.LaunchOnly };
  }

  return message;
}

export const previewedTransport = (transport: Transport, preview: string): Transport => ({
  ...transport,
  send: (message) => transport.send(previewed(message, preview))
});

export type EditorWiring = { origin: SocketOrigin; transport: (transport: Transport) => Transport; platform: (platform: Platform) => Platform };

function inPageLogs(platform: Platform): Platform {
  let lines: string[] = [];

  return {
    ...platform,
    log: (line) => {
      platform.log(line);
      lines = [...lines, plain(line).trimEnd()].slice(-LOG_LINES);
    },
    showLogs: () => platform.send({ kind: ToView.Logs, text: lines.join('\n') })
  };
}

const onboarded = { read: async () => Onboarding.Seen, markSeen: async () => undefined };

const cloudHosted = ({ notices: _, ...platform }: Platform): Platform => inPageLogs({ ...platform, onboarding: onboarded });

export function editorWiring(host: Host): EditorWiring {
  if (host.mode === HostMode.Local) {
    return { origin: SocketOrigin.Own, transport: (transport) => transport, platform: (platform) => platform };
  }

  return { origin: SocketOrigin.Tunneled, transport: (transport) => previewedTransport(transport, host.preview), platform: cloudHosted };
}
