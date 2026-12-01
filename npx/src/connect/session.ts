import type { Room } from './code';

export enum Mode {
  Local = 'local',
  Cloud = 'cloud'
}

export type Peer = { userId: string; name: string; role: string; selection?: string | null };

export type Peers = { self: string; peers: Peer[] };

const SOURCE = /^(.*):(\d+):(\d+)$/;

function textOf({ name, selection }: Peer): string {
  const match = selection?.match(SOURCE);
  const where = match ? `${match[1]} line ${match[2]}, column ${match[3]}` : selection;
  return `Selected in Feega Cloud by ${name}: ${where}.`;
}

export function cloudSession({ repo, ref, dir }: Room & { dir: string }) {
  let people: Peer[] = [];
  let chosen: Peer | null = null;

  function peers(room: Peers) {
    const before = new Map(people.map((p) => [p.userId, p.selection]));
    const fresh = room.peers.find((p) => p.userId !== room.self && p.selection && p.selection !== before.get(p.userId));
    const kept = chosen && room.peers.find((p) => p.userId === chosen?.userId && p.selection);
    chosen = fresh ?? kept ?? null;
    people = room.peers;
  }

  const selection = () => (chosen ? textOf(chosen) : null);

  const info = () => ({ mode: Mode.Cloud, repo, ref, project: dir, people: people.map((p) => p.name) });

  return { peers, selection, info };
}
