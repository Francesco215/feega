import { redirect } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { PageServerLoad } from './$types';
import { cloudEntry } from '$lib/server/cloud/entry';
import { sandboxEntryPath } from '$lib/server/cloud-sandbox/entry';
import { listMemberships } from '$lib/server/repos/orgs';
import { chooseOrg, ORG_COOKIE } from '$lib/server/tenancy/context';
import { loginPathFor } from '$lib/return-path';
import { NEW_PROJECT, repoOfSlug } from '$lib/projects/paths';
import { DASHBOARD_PATH } from '$lib/settings/paths';

const SEE_OTHER = 303;
const MOBILE_HINT = '?1';
const MOBILE_AGENT = /Mobile|iPhone|Android/i;
const FORCE_PARAM = 'runtime';
const FORCE_SANDBOX = 'sandbox';

export const load: PageServerLoad = async ({ params, url, cookies, request, locals: { safeGetSession, db } }) => {
  const { user } = await safeGetSession();
  const client = user ? await db() : null;
  if (!user || !client) {
    throw redirect(SEE_OTHER, loginPathFor(url));
  }

  const repo = repoOfSlug(params.project);
  if (params.project !== NEW_PROJECT && !repo) {
    throw redirect(SEE_OTHER, DASHBOARD_PATH);
  }

  const chosen = cookies.get(ORG_COOKIE) ?? null;
  const org = repo ? chooseOrg(await listMemberships(client, user.id), chosen) : null;
  const headers = request?.headers;
  const phone = headers?.get('sec-ch-ua-mobile') === MOBILE_HINT || MOBILE_AGENT.test(headers?.get('user-agent') ?? '');
  const target =
    org && repo ? await sandboxEntryPath({ db: client as never, orgId: org.org.id, repo, phone, forced: url.searchParams.get(FORCE_PARAM) === FORCE_SANDBOX, env, nowMs: Date.now() }).catch(() => null) : null;
  if (target) {
    throw redirect(SEE_OTHER, target);
  }

  return cloudEntry(client, user.id, chosen);
};
