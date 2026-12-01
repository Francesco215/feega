import { createHmac, timingSafeEqual } from 'node:crypto';

const DEV_SECRET = 'feega-cloud-dev-only';
const CODE_TTL_MS = 15 * 60 * 1000;

export const secretOf = (env) => env.FEEGA_CLOUD_SECRET || DEV_SECRET;

const signOf = (body, secret) => createHmac('sha256', secret).update(body).digest('base64url');

export function codeOf({ repo, ref }, secret, now = Date.now()) {
  const body = Buffer.from(JSON.stringify({ repo, ref, exp: now + CODE_TTL_MS })).toString('base64url');
  return `${body}.${signOf(body, secret)}`;
}

function signedBy(body, sign, secret) {
  const expected = Buffer.from(signOf(body, secret));
  const given = Buffer.from(sign);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function roomOfCode(code, secret, now = Date.now()) {
  const [body = '', sign = ''] = String(code).split('.');
  if (!signedBy(body, sign, secret)) {
    return null;
  }

  const { repo, ref, exp } = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  return exp > now ? { repo, ref } : null;
}
