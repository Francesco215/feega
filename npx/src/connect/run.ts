import { execFile } from 'node:child_process';
import { existsSync, watch } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { userInfo } from 'node:os';
import { promisify } from 'node:util';
import { WebSocket } from 'ws';
import { editorRegistry } from '../../../inspect/src/host/local-bridge/editors';
import { startBridge } from '../../../inspect/src/host/local-bridge/server';
import { roomOf } from './code';
import { checkoutOf, type Git } from './checkout';
import { changedPaths, fileSync, insideOf, type Disk } from './sync';
import { cloudSession, type Peers } from './session';
import { cloudUrlOf } from '../../../inspect/src/host/review-link';

const SETTLE_MS = 150;
const BAD_CODE = 'this code is not a Feega Cloud session code';

type Say = (line: string) => void;

const run = promisify(execFile);
const git: Git = async (args, cwd) => (await run('git', args, { cwd })).stdout;

function diskAt(root: string): Disk {
  return {
    read: (path) => readFile(insideOf(root, path) ?? '', 'utf8').catch(() => null),
    write: async (path, content) => {
      const full = insideOf(root, path);
      if (!full) {
        return;
      }
      await mkdir(dirname(full), { recursive: true });
      await writeFile(full, content);
    }
  };
}

const roomUrlOf = (base: string, code: string, name: string) => `${base.replace(/^http/, 'ws')}/room?${new URLSearchParams({ code, name })}`;

function watchSettled(root: string, changed: (path: string) => void) {
  const timers = new Map<string, NodeJS.Timeout>();
  return watch(root, { recursive: true }, (_, file) => {
    if (!file) {
      return;
    }
    const path = file.toString().split('\\').join('/');
    clearTimeout(timers.get(path));
    timers.set(path, setTimeout(() => changed(path), SETTLE_MS));
  });
}

export async function connect(code: string, cwd: string, env: NodeJS.ProcessEnv, say: Say): Promise<boolean> {
  const room = roomOf(code);
  if (!room) {
    say(`feega: ${BAD_CODE}`);
    return false;
  }

  const dir = await checkoutOf({ ...room, cwd, git, has: existsSync });
  say(`feega: ${room.repo}@${room.ref} in ${dir}`);

  const cloud = cloudUrlOf(env);
  const session = cloudSession({ ...room, dir, cloud });
  const socket = new WebSocket(roomUrlOf(cloud, code, `${userInfo().username}'s computer`));
  const sync = fileSync({ disk: diskAt(dir), send: (path, content) => socket.send(JSON.stringify({ kind: 'write', path, content })) });

  const fromRoom: Record<string, (message: Record<string, unknown>) => void> = {
    room: (message) => session.named(String(message.id)),
    sync: () => void git(['status', '--porcelain', '--untracked-files=all'], dir).then((status) => sync.resend(changedPaths(status))),
    peers: (message) => session.peers(message as unknown as Peers),
    write: (message) => {
      say(`feega: ${message.from} wrote ${message.path}`);
      void sync.took(String(message.path), String(message.content));
    }
  };
  socket.on('message', (data) => {
    const message = JSON.parse(String(data));
    fromRoom[message.kind]?.(message);
  });

  await new Promise<void>((resolve, reject) => socket.once('open', resolve).once('error', reject));
  const watcher = watchSettled(dir, (path) => void sync.changed(path));

  const bridge = await startBridge({ selection: session.selection, changes: () => [], screenshot: async () => null, context: async () => session.selection(), session: session.info });
  const registry = editorRegistry();
  const entry = { projectRoot: dir, port: bridge.port, token: bridge.token, pid: process.pid, lastActiveAt: Date.now() };
  registry.save(entry);

  const stop = () => {
    watcher.close();
    socket.close();
    registry.drop(entry);
    void bridge.close().then(() => process.exit(0));
  };
  socket.once('close', () => {
    say('feega: the Cloud session closed');
    stop();
  });
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);

  say('feega: connected. Your agent edits files here; the browser updates live. Ctrl+C to leave.');
  return true;
}
