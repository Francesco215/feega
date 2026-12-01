import { createHash, randomBytes } from 'node:crypto';

const ID_BYTES = 6;
export const Role = { Editor: 'editor', Computer: 'computer' };
const DEFAULT_REF = 'HEAD';
const ROOM_ID_LENGTH = 12;

export const roomKeyOf = (repo, ref) => `${repo.toLowerCase()}@${ref || DEFAULT_REF}`;

export const roomIdOf = (repo, ref) => createHash('sha256').update(roomKeyOf(repo, ref)).digest('hex').slice(0, ROOM_ID_LENGTH);

export function roomsOf() {
  const rooms = new Map();

  function tell(key) {
    const members = [...(rooms.get(key)?.values() ?? [])];
    const peers = members.map(({ id, name, role, selection }) => ({ userId: id, name, role, selection }));
    members.forEach((member) => member.send({ kind: 'peers', self: member.id, peers }));
  }

  function join(key, { name, send, role = Role.Editor }) {
    const member = { id: randomBytes(ID_BYTES).toString('hex'), name, role, send, selection: undefined };
    const room = rooms.get(key) ?? new Map();
    rooms.set(key, room.set(member.id, member));
    tell(key);

    function select(selection) {
      member.selection = selection ?? undefined;
      tell(key);
    }

    const others = () => [...room.values()].filter((other) => other.id !== member.id);

    const write = (path, content) => others().forEach((other) => other.send({ kind: 'write', from: name, path, content }));

    const sync = () => others().forEach((other) => other.send({ kind: 'sync', from: name }));

    function leave() {
      room.delete(member.id);
      if (!room.size) {
        rooms.delete(key);
      }
      tell(key);
    }

    return { id: member.id, select, write, sync, leave };
  }

  return { join };
}
