import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { authorizeError, clientNameOf, completeAuthorize, denyRedirect, errorRedirect, type AuthorizeParams } from '$lib/server/mcp/oauth';
import { dbOAuthStore } from '$lib/server/mcp/oauth-db';
import { resourceOf } from '$lib/server/mcp/http';

enum Http {
  BadRequest = 400,
  Unauthorized = 401,
  SeeOther = 303
}

const MS_PER_S = 1000;

const FIELD_NAMES = ['response_type', 'client_id', 'redirect_uri', 'code_challenge', 'code_challenge_method', 'state', 'resource'] as const;

type Fields = Record<(typeof FIELD_NAMES)[number], string>;

const fieldsOf = (source: URLSearchParams): Fields => Object.fromEntries(FIELD_NAMES.map((name) => [name, source.get(name) ?? ''])) as Fields;

const paramsOf = (fields: Fields): AuthorizeParams => ({
  clientId: fields.client_id,
  redirectUri: fields.redirect_uri,
  challenge: fields.code_challenge,
  challengeMethod: fields.code_challenge_method,
  responseType: fields.response_type,
  resource: fields.resource,
  state: fields.state
});

async function postedParams(request: Request): Promise<AuthorizeParams> {
  const form = await request.formData();
  const posted = new URLSearchParams();
  form.forEach((value, name) => typeof value === 'string' && posted.set(name, value));

  return paramsOf(fieldsOf(posted));
}

export const load: PageServerLoad = async ({ url, locals: { safeGetSession } }) => {
  const { session, user } = await safeGetSession();
  if (!session || !user) {
    throw redirect(Http.SeeOther, `/login?next=${encodeURIComponent(`${url.pathname}${url.search}`)}`);
  }

  const fields = fieldsOf(url.searchParams);
  const params = paramsOf(fields);
  const problem = await authorizeError(dbOAuthStore, params, resourceOf(url.origin));
  if (problem?.redirect) {
    throw redirect(Http.SeeOther, errorRedirect(params, problem));
  }

  return { email: user.email ?? '', fields, clientName: problem ? '' : await clientNameOf(dbOAuthStore, params.clientId), failure: problem ? `${problem.error_description}.` : null };
};

export const actions: Actions = {
  allow: async ({ request, url, locals: { safeGetSession } }) => {
    const { session, user } = await safeGetSession();
    if (!session || !user) {
      return fail(Http.Unauthorized, { error: 'Sign in first.' });
    }

    const params = await postedParams(request);
    const problem = await authorizeError(dbOAuthStore, params, resourceOf(url.origin));
    if (problem) {
      return fail(Http.BadRequest, { error: problem.error_description });
    }

    throw redirect(Http.SeeOther, await completeAuthorize(dbOAuthStore, params, { userId: user.id, now: Math.floor(Date.now() / MS_PER_S) }));
  },

  deny: async ({ request, url }) => {
    const params = await postedParams(request);
    const problem = await authorizeError(dbOAuthStore, params, resourceOf(url.origin));
    if (problem) {
      return fail(Http.BadRequest, { error: problem.error_description });
    }

    throw redirect(Http.SeeOther, denyRedirect(params));
  }
};
