import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { SOCKET_PATH } from '../messages';
import { editorServer, SocketOrigin, type EditorServer } from './editor-server';

let server: EditorServer | null = null;

afterEach(async () => {
  await server?.close();
  server = null;
});

const opened = (url: string, origin?: string) =>
  new Promise<boolean>((resolve) => {
    const socket = new WebSocket(`${url.replace('http', 'ws')}${SOCKET_PATH.slice(1)}`, origin ? { origin } : {});
    socket.once('open', () => (socket.close(), resolve(true)));
    socket.once('error', () => resolve(false));
  });

describe('the editor socket', () => {
  it('takes only its own page when the editor runs on this machine', async () => {
    server = await editorServer('.', 0, SocketOrigin.Own);

    expect(await opened(server.url)).toBe(false);
    expect(await opened(server.url, 'http://evil.test')).toBe(false);
    expect(await opened(server.url, server.url.slice(0, -1))).toBe(true);
  });

  it('takes the socket tunneled from the browser page that runs the VM', async () => {
    server = await editorServer('.', 0, SocketOrigin.Tunneled);

    expect(await opened(server.url)).toBe(true);
  });
});
