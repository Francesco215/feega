import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { Http, openSessionCall, reject } from '$lib/server/cloud/access';
import { heartbeat, Outcome } from '$lib/server/cloud/sessions';

export const POST: RequestHandler = async ({ request, params }) => {
  const opened = await openSessionCall(request, params.id);
  if (opened instanceof Response) {
    return opened;
  }

  const outcome = await heartbeat(opened.call.supabase, opened.session, opened.call.user.id, new Date());
  if (outcome === Outcome.NotHost) {
    return reject('host_only', Http.Forbidden);
  }
  if (outcome === Outcome.Ended) {
    return reject('session_ended', Http.Conflict);
  }

  return json({ ok: true }, { status: Http.Ok });
};
