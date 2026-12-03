import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { cloudEntry } from '$lib/server/cloud/entry';
import { ORG_COOKIE } from '$lib/server/tenancy/context';
import { loginPathFor } from '$lib/return-path';
import { NEW_PROJECT, repoOfSlug } from '$lib/projects/paths';
import { DASHBOARD_PATH } from '$lib/settings/paths';

const SEE_OTHER = 303;

export const load: PageServerLoad = async ({ params, url, cookies, locals: { safeGetSession, db } }) => {
  const { user } = await safeGetSession();
  const client = user ? await db() : null;
  if (!user || !client) {
    throw redirect(SEE_OTHER, loginPathFor(url));
  }

  if (params.project !== NEW_PROJECT && !repoOfSlug(params.project)) {
    throw redirect(SEE_OTHER, DASHBOARD_PATH);
  }

  return cloudEntry(client, user.id, cookies.get(ORG_COOKIE) ?? null);
};
