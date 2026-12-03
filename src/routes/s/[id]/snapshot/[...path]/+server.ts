import type { RequestHandler } from './$types';
import { snapshotFile, SNAPSHOT_CSP } from '$lib/server/cloud/snapshot';
import { visitorDb, visitorSession } from '$lib/server/cloud/visitor-db';

const UNAUTHORIZED = 401;
const NOT_FOUND = 404;

export const GET: RequestHandler = async ({ params, locals: { safeGetSession, db } }) => {
  const { user } = await safeGetSession();
  const client = user ? await db() : null;
  if (!user || !client) {
    return new Response('Unauthorized', { status: UNAUTHORIZED });
  }

  const service = visitorDb();
  if (!(await visitorSession(service, params.id, user.id))) {
    return new Response('Not found', { status: NOT_FOUND });
  }

  const file = await snapshotFile(service, params.id, params.path);
  if (!file) {
    return new Response('Not found', { status: NOT_FOUND });
  }

  return new Response(file.body as BodyInit, {
    headers: {
      'content-type': file.contentType,
      'content-security-policy': SNAPSHOT_CSP,
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, max-age=300'
    }
  });
};
