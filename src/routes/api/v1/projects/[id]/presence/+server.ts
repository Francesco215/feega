import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { openOrg } from '$lib/server/cli-auth';
import { bodyOf, Http, reject } from '$lib/server/cloud/access';
import { whoIs } from '$lib/server/projects/who';
import { beat, BeatOutcome } from '$lib/server/projects/store';
import { isProjectId, parsePresence } from '$lib/server/projects/validate';

export const POST: RequestHandler = async ({ request, params }) => {
  const opened = await openOrg(request);
  if (opened.error) {
    return opened.error;
  }

  if (!isProjectId(params.id)) {
    return reject('project_not_found', Http.NotFound);
  }

  const input = parsePresence(await bodyOf(request));
  if (!input) {
    return reject('invalid_presence', Http.BadRequest);
  }

  const { supabase, user, orgId } = opened.call;
  const outcome = await beat(supabase, orgId, await whoIs(supabase, user.id), params.id, input, new Date());
  if (outcome === BeatOutcome.NotFound) {
    return reject('project_not_found', Http.NotFound);
  }

  return json({ ok: true }, { status: Http.Ok });
};
