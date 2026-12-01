import { randomBytes } from 'node:crypto';

const COOKIE = 'feega_cloud';
const ID_BYTES = 24;

export const cookieOf = (id) => `${COOKIE}=${id}; HttpOnly; SameSite=Lax; Path=/`;

export function sessionIdOf(header = '') {
  const pair = header.split(';').map((p) => p.trim()).find((p) => p.startsWith(`${COOKIE}=`));
  return pair?.slice(COOKIE.length + 1) ?? '';
}

export function sessionStore() {
  const sessions = new Map();

  function start(data) {
    const id = randomBytes(ID_BYTES).toString('hex');
    sessions.set(id, data);
    return id;
  }

  const of = (header) => sessions.get(sessionIdOf(header)) ?? null;
  const update = (header, data) => sessions.set(sessionIdOf(header), data);
  const end = (header) => sessions.delete(sessionIdOf(header));

  return { start, of, update, end };
}
