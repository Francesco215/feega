import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { cloudAccessOf } from '$lib/server/cloud/invites';

const SEE_OTHER = 303;

export const load: PageServerLoad = async ({ locals: { safeGetSession } }) => {
  const { user } = await safeGetSession();
  if (!user) {
    throw redirect(SEE_OTHER, '/login');
  }

  return { access: cloudAccessOf(user.email) };
};
