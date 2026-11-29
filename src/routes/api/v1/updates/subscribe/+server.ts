import { z } from 'zod';
import type { RequestHandler } from './$types';
import { dbSubscribe } from '$lib/server/updates/subscribers-db';

const NO_CONTENT = 204;
const BAD_REQUEST = 400;

const Body = z.object({ email: z.string().trim().toLowerCase().email().max(254) });

export const POST: RequestHandler = async ({ request }) => {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return new Response(null, { status: BAD_REQUEST });
  }

  await dbSubscribe(parsed.data.email);
  return new Response(null, { status: NO_CONTENT });
};
