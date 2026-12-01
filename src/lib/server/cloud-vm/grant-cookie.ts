import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const CIPHER = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_PURPOSE = 'cloud-github-grant.';

export type Grant = { token: string; expiresAt: number; refreshToken: string | null; refreshExpiresAt: number };

export type GitHubUser = { login: string; avatar: string };

export type HeldGrant = { userId: string; grant: Grant; user: GitHubUser };

const keyOf = (secret: string) => createHash('sha256').update(KEY_PURPOSE + secret).digest();

const finite = (at: number) => (Number.isFinite(at) ? at : null);

const restored = (at: number | null) => at ?? Infinity;

export function sealGrant(held: HeldGrant, secret: string): string {
  const { grant } = held;
  const plain = JSON.stringify({ ...held, grant: { ...grant, expiresAt: finite(grant.expiresAt), refreshExpiresAt: finite(grant.refreshExpiresAt) } });
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(CIPHER, keyOf(secret), iv);
  const sealed = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);

  return Buffer.concat([iv, cipher.getAuthTag(), sealed]).toString('base64url');
}

function unsealed(cookie: string, secret: string): HeldGrant | null {
  try {
    const bytes = Buffer.from(cookie, 'base64url');
    const decipher = createDecipheriv(CIPHER, keyOf(secret), bytes.subarray(0, IV_BYTES));
    decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    const plain = Buffer.concat([decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString('utf8');

    return JSON.parse(plain);
  } catch {
    return null;
  }
}

export function openGrant(cookie: string | undefined, secret: string, userId: string): HeldGrant | null {
  const held = cookie ? unsealed(cookie, secret) : null;
  if (held?.userId !== userId) {
    return null;
  }

  const { grant } = held;
  return { ...held, grant: { ...grant, expiresAt: restored(grant.expiresAt), refreshExpiresAt: restored(grant.refreshExpiresAt) } };
}
