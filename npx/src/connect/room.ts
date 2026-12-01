import { RealtimeClient } from '@supabase/realtime-js';
import { randomUUID } from 'node:crypto';
import { WebSocket } from 'ws';

export type RoomTicket = { id: string; channel: string; name: string; realtime: { url: string; key: string }; token: string };

export type Peer = { userId: string; name: string; role: string; selection?: string };

export type FromRoom =
  | { kind: 'room'; id: string }
  | { kind: 'peers'; self: string; peers: Peer[] }
  | { kind: 'write'; from: string; path: string; content: string }
  | { kind: 'sync'; from: string }
  | { kind: 'closed' };

type Presence = { name?: string; role?: string; joinedAt?: number; selection?: string };

type Handler = (arg: { payload?: Record<string, unknown> }) => void;

export type Channel = {
  on: (type: 'presence' | 'broadcast', filter: { event: string }, run: Handler) => Channel;
  subscribe: (status: (status: string) => void) => Channel;
  track: (presence: Presence) => Promise<unknown>;
  send: (message: { type: 'broadcast'; event: string; payload: Record<string, unknown> }) => Promise<unknown>;
  presenceState: () => Record<string, Presence[]>;
  unsubscribe: () => Promise<unknown>;
};

export type Realtime = { channel: (name: string, opts: object) => Channel; disconnect: () => void };

type Fetch = (url: string) => Promise<Response>;

enum Status {
  Subscribed = 'SUBSCRIBED',
  Closed = 'CLOSED',
  Error = 'CHANNEL_ERROR',
  TimedOut = 'TIMED_OUT'
}

enum Broadcast {
  Write = 'write',
  Sync = 'sync'
}

const COMPUTER_ROLE = 'computer';
const ENDED = new Set<string>([Status.Closed, Status.Error, Status.TimedOut]);
const REALTIME_PATH = '/realtime/v1';

export async function ticketOf(fetch: Fetch, base: string, code: string, name: string): Promise<RoomTicket> {
  const response = await fetch(`${base.replace(/\/$/, '')}/api/cloud/room?${new URLSearchParams({ code, name })}`);
  if (!response.ok) {
    throw new Error(await response.text());
  }

  return response.json();
}

export function realtimeOf({ realtime, token }: RoomTicket): Realtime {
  const endpoint = `${realtime.url.replace(/^http/, 'ws')}${REALTIME_PATH}`;
  const client = new RealtimeClient(endpoint, { params: { apikey: realtime.key }, transport: WebSocket as never });
  void client.setAuth(token);

  return client as unknown as Realtime;
}

function peersOf(state: Record<string, Presence[]>, self: string): FromRoom {
  const peers = Object.entries(state)
    .map(([userId, [presence]]) => ({ userId, presence }))
    .filter(({ presence }) => presence?.name)
    .sort((a, b) => (a.presence.joinedAt ?? 0) - (b.presence.joinedAt ?? 0))
    .map(({ userId, presence }) => ({ userId, name: presence.name as string, role: presence.role ?? '', selection: presence.selection }));

  return { kind: 'peers', self, peers };
}

export function joinRoom(ticket: RoomTicket, realtime: Realtime, deliver: (message: FromRoom) => void) {
  const self = randomUUID();
  const channel = realtime.channel(ticket.channel, { config: { private: true, presence: { key: self }, broadcast: { self: false } } });

  channel.on('presence', { event: 'sync' }, () => deliver(peersOf(channel.presenceState(), self)));
  for (const event of Object.values(Broadcast)) {
    channel.on('broadcast', { event }, ({ payload }) => deliver({ kind: event, ...payload } as FromRoom));
  }

  const opened = new Promise<void>((resolve) =>
    channel.subscribe((status) => {
      if (ENDED.has(status)) {
        deliver({ kind: 'closed' });
        return;
      }
      if (status !== Status.Subscribed) {
        return;
      }

      deliver({ kind: 'room', id: ticket.id });
      void channel.track({ name: ticket.name, role: COMPUTER_ROLE, joinedAt: Date.now() }).then(() => resolve());
    })
  );

  const write = (path: string, content: string) => void channel.send({ type: 'broadcast', event: Broadcast.Write, payload: { from: ticket.name, path, content } });

  const leave = () => {
    void channel.unsubscribe();
    realtime.disconnect();
  };

  return { opened, write, leave };
}
