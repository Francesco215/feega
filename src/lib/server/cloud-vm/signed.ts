import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const CODE_TTL_MS = 15 * 60 * 1000;
const DEFAULT_REF = 'HEAD';
const ROOM_ID_LENGTH = 12;
const CHANNEL_PREFIX = 'cloud-room:';

export type Room = { repo: string; ref: string };

const signOf = (body: string, secret: string) => createHmac('sha256', secret).update(body).digest('base64url');

function signedBy(body: string, sign: string, secret: string): boolean {
  const expected = Buffer.from(signOf(body, secret));
  const given = Buffer.from(sign);

  return given.length === expected.length && timingSafeEqual(given, expected);
}

export const roomKeyOf = (repo: string, ref: string) => `${repo.toLowerCase()}@${ref || DEFAULT_REF}`;

export const roomIdOf = (repo: string, ref: string) => createHash('sha256').update(roomKeyOf(repo, ref)).digest('hex').slice(0, ROOM_ID_LENGTH);

export const channelOf = (repo: string, ref: string, secret: string) => `${CHANNEL_PREFIX}${signOf(`room.${roomKeyOf(repo, ref)}`, secret)}`;

export function codeOf({ repo, ref }: Room, secret: string, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ repo, ref, exp: now + CODE_TTL_MS })).toString('base64url');

  return `${body}.${signOf(body, secret)}`;
}

export function roomOfCode(code: string, secret: string, now = Date.now()): Room | null {
  const [body = '', sign = ''] = code.split('.');
  if (!signedBy(body, sign, secret)) {
    return null;
  }

  const { repo, ref, exp } = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  return exp > now ? { repo, ref } : null;
}

export const previewTokenOf = (id: string, expiresAt: number, secret: string) => `${expiresAt}.${signOf(`${id}.${expiresAt}`, secret)}`;

export function tokenExpiry(id: string, token: string | null | undefined, secret: string, now = Date.now()): number | null {
  const [stamp = '', sign = ''] = String(token ?? '').split('.');
  if (!signedBy(`${id}.${stamp}`, sign, secret)) {
    return null;
  }

  const expiresAt = Number(stamp);
  return expiresAt > now ? expiresAt : null;
}
