import { SignJWT } from 'jose';

const AUTHENTICATED = 'authenticated';
const HS256 = 'HS256';
const MS_PER_S = 1000;

export function roomTokenMinter(secret: string | undefined) {
  if (!secret) {
    return null;
  }

  const key = new TextEncoder().encode(secret);
  return (userId: string, until: number) =>
    new SignJWT({ role: AUTHENTICATED })
      .setProtectedHeader({ alg: HS256 })
      .setSubject(userId)
      .setAudience(AUTHENTICATED)
      .setIssuedAt()
      .setExpirationTime(Math.floor(until / MS_PER_S))
      .sign(key);
}
