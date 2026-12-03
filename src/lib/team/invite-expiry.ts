export enum Expiry {
  Expired = 'expired',
  Today = 'today',
  Days = 'days'
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function expiryOf(expiresAt: string, now: Date): { kind: Expiry; days: number } {
  const left = Date.parse(expiresAt) - now.getTime();
  if (left <= 0) {
    return { kind: Expiry.Expired, days: 0 };
  }
  if (left <= DAY_MS) {
    return { kind: Expiry.Today, days: 0 };
  }
  return { kind: Expiry.Days, days: Math.ceil(left / DAY_MS) };
}
