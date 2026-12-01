import { describe, expect, it } from 'vitest';
import { joinRoom, realtimeOf, ticketOf, type Channel, type FromRoom, type RoomTicket } from './room';

const TICKET: RoomTicket = { id: 'abc123', channel: 'cloud-room:hmac', name: "ada's computer", realtime: { url: 'https://x.supabase.co', key: 'anon' }, token: 'seat-jwt' };

function fakeChannel() {
  const handlers: { type: string; event: string; run: (arg: { payload?: Record<string, unknown> }) => void }[] = [];
  const sent: unknown[] = [];
  const tracked: unknown[] = [];
  let state: Record<string, unknown[]> = {};
  let status: (s: string) => void = () => {};

  const channel: Channel = {
    on: (type, { event }, run) => {
      handlers.push({ type, event, run: run as (arg: { payload?: Record<string, unknown> }) => void });
      return channel;
    },
    subscribe: (cb) => {
      status = cb;
      return channel;
    },
    track: async (presence) => {
      tracked.push(presence);
      return 'ok';
    },
    send: async (message) => {
      sent.push(message);
      return 'ok';
    },
    presenceState: () => state as never,
    unsubscribe: async () => 'ok'
  };

  const fire = (type: string, event: string, payload?: Record<string, unknown>) => handlers.filter((h) => h.type === type && h.event === event).forEach((h) => h.run({ payload }));

  return {
    channel,
    sent,
    tracked,
    status: (s: string) => status(s),
    presence: (next: Record<string, unknown[]>) => {
      state = next;
      fire('presence', 'sync');
    },
    broadcast: (event: string, payload: Record<string, unknown>) => fire('broadcast', event, payload)
  };
}

function joined() {
  const fake = fakeChannel();
  const opened: { name: string; opts: unknown }[] = [];
  const got: FromRoom[] = [];
  const link = joinRoom(TICKET, { channel: (name, opts) => (opened.push({ name, opts }), fake.channel), disconnect: () => {} }, (m) => got.push(m));
  return { fake, opened, got, link };
}

describe('the room ticket', () => {
  it('is asked of the web app with the code and the computer name', async () => {
    const asked: string[] = [];
    const ticket = await ticketOf(async (url) => (asked.push(String(url)), new Response(JSON.stringify(TICKET))), 'https://oh.feega.app/', 'c0de', "ada's computer");

    expect(asked).toEqual(['https://oh.feega.app/api/cloud/room?code=c0de&name=ada%27s+computer']);
    expect(ticket).toEqual(TICKET);
  });

  it('fails with what the web app said', async () => {
    const refused = ticketOf(async () => new Response('this code is not a Feega Cloud session code', { status: 403 }), 'https://oh.feega.app', 'x', 'y');

    await expect(refused).rejects.toThrow('this code is not a Feega Cloud session code');
  });
});

describe('the Realtime room', () => {
  it('joins the channel of the ticket and names the room', async () => {
    const { fake, opened, got, link } = joined();
    fake.status('SUBSCRIBED');
    await link.opened;

    expect(opened[0].name).toBe('cloud-room:hmac');
    expect(opened[0].opts).toMatchObject({ config: { private: true } });
    expect(fake.tracked[0]).toMatchObject({ name: "ada's computer", role: 'computer' });
    expect(got[0]).toEqual({ kind: 'room', id: 'abc123' });
  });

  it('hands on the people in the room from presence, oldest first', () => {
    const { fake, got } = joined();
    fake.presence({ b: [{ name: 'bo', role: 'editor', joinedAt: 2, selection: 'a.svelte:1:2' }], a: [{ name: 'ada', role: 'computer', joinedAt: 1 }] });

    const peers = got.find((m) => m.kind === 'peers');
    expect(peers).toMatchObject({ peers: [{ userId: 'a', name: 'ada' }, { userId: 'b', name: 'bo', selection: 'a.svelte:1:2' }] });
  });

  it('hands on writes and sync requests from the browser', () => {
    const { fake, got } = joined();
    fake.broadcast('write', { from: 'bo', path: 'src/a.ts', content: 'x' });
    fake.broadcast('sync', { from: 'bo' });

    expect(got).toEqual([
      { kind: 'write', from: 'bo', path: 'src/a.ts', content: 'x' },
      { kind: 'sync', from: 'bo' }
    ]);
  });

  it('broadcasts a local write under the computer name', () => {
    const { fake, link } = joined();
    link.write('src/a.ts', 'y');

    expect(fake.sent).toEqual([{ type: 'broadcast', event: 'write', payload: { from: "ada's computer", path: 'src/a.ts', content: 'y' } }]);
  });

  it('says when the channel closes', () => {
    const { fake, got } = joined();
    fake.status('CLOSED');

    expect(got).toEqual([{ kind: 'closed' }]);
  });
});

describe('the Realtime client', () => {
  it('authenticates as the seat the server issued', () => {
    const client = realtimeOf(TICKET) as unknown as { accessTokenValue: string | null };

    expect(client.accessTokenValue).toBe('seat-jwt');
  });
});
