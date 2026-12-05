import { error, redirect } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { PageServerLoad } from './$types';
import { isAdmin } from '$lib/server/admin/admins';
import { loadStats } from '$lib/server/admin/stats';
import { loadInsights } from '$lib/server/admin/stats-insights';
import { parseRange } from '$lib/server/admin/stats-range';
import { insightsDb, statsDb } from '$lib/server/admin/stats-db';

const SEE_OTHER = 303;
const NOT_FOUND = 404;

export const load: PageServerLoad = async ({ locals: { safeGetSession }, url }) => {
  const { user } = await safeGetSession();
  if (!user) {
    throw redirect(SEE_OTHER, '/login');
  }
  if (!isAdmin(user.email, env.ADMIN_EMAILS)) {
    throw error(NOT_FOUND);
  }

  const [stats, insights] = await Promise.all([loadStats(statsDb), loadInsights(insightsDb, parseRange(url.searchParams, new Date()), new Date())]);

  return { ...stats, insights };
};
