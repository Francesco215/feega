import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { cloudAccessOf } from '$lib/server/cloud/invites';
import { loginPathFor } from '$lib/return-path';

const SEE_OTHER = 303;

export const load: PageServerLoad = async ({ url, locals: { safeGetSession } }) => {
  const { user } = await safeGetSession();
  if (!user) {
    throw redirect(SEE_OTHER, loginPathFor(url));
  }

  return { access: cloudAccessOf(user.email) };
};
