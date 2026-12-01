import { randomBytes } from 'node:crypto';

const ID_BYTES = 6;
const ROLE = 'editor';
const DEFAULT_REF = 'HEAD';

export const roomKeyOf = (repo, ref) => `${repo.toLowerCase()}@${ref || DEFAULT_REF}`;

export function roomsOf() {
  const rooms = new Map();

  function tell(key) {
    const members = [...(rooms.get(key)?.values() ?? [])];
    const peers = members.map(({ id, name, selection }) => ({ userId: id, name, role: ROLE, selection }));
    members.forEach((member) => member.send({ kind: 'peers', self: member.id, peers }));
  }

  function join(key, { name, send }) {
    const member = { id: randomBytes(ID_BYTES).toString('hex'), name, send, selection: undefined };
    const room = rooms.get(key) ?? new Map();
    rooms.set(key, room.set(member.id, member));
    tell(key);

    function select(selection) {
      member.selection = selection ?? undefined;
      tell(key);
    }

    function write(path, content) {
      const others = [...room.values()].filter((other) => other.id !== member.id);
      others.forEach((other) => other.send({ kind: 'write', from: name, path, content }));
    }

    function leave() {
      room.delete(member.id);
      if (!room.size) {
        rooms.delete(key);
      }
      tell(key);
    }

    return { id: member.id, select, write, leave };
  }

  return { join };
}
