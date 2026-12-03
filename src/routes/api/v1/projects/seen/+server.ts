import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { openOrg } from '$lib/server/cli-auth';
import { bodyOf, Http, reject } from '$lib/server/cloud/access';
import { whoIs } from '$lib/server/projects/who';
import { seenProject } from '$lib/server/projects/store';
import { parseSeen } from '$lib/server/projects/validate';

export const POST: RequestHandler = async ({ request }) => {
  const opened = await openOrg(request);
  if (opened.error) {
    return opened.error;
  }

  const input = parseSeen(await bodyOf(request));
  if (!input) {
    return reject('invalid_project', Http.BadRequest);
  }

  const { supabase, user, orgId } = opened.call;
  const id = await seenProject(supabase, orgId, await whoIs(supabase, user.id), input, new Date());

  return json({ id }, { status: Http.Ok });
};
