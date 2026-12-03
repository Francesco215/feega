import type { PageServerLoad } from './$types';
import { linksOf } from '$lib/server/cloud/links';
import { visitorDb } from '$lib/server/cloud/visitor-db';

export const load: PageServerLoad = async ({ locals: { safeGetSession } }) => {
  const { user } = await safeGetSession();
  if (!user) {
    return { links: [] };
  }

  return { links: await linksOf(visitorDb(), user.id, new Date()) };
};
