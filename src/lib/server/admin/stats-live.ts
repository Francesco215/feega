import { env } from '$env/dynamic/private';
import { stripe } from '$lib/server/stripe';
import type { AdminPage } from '$lib/admin/pages';
import type { BillingSource } from './billing-metrics';
import { stripeBilling, type StripeReader } from './billing-stripe';
import { growthDb } from './growth-db';
import { loadAdminPage } from './stats-page';
import { insightsDb, statsDb } from './stats-db';
import { projectsDb } from './projects-db';
import type { StatsRange } from './stats-range';
import { TRAFFIC_TOKEN_ENV } from './traffic-sites';
import { vercelTraffic, type TrafficSource } from './traffic-vercel';

let reader: BillingSource | null = null;

const liveBilling: BillingSource = {
  snapshot: () => {
    reader ??= stripeBilling(stripe() as unknown as StripeReader);
    return reader.snapshot();
  }
};

let visits: TrafficSource | null = null;

const liveTraffic: TrafficSource = {
  visits: (query) => {
    visits ??= vercelTraffic({ token: env[TRAFFIC_TOKEN_ENV], fetcher: fetch });
    return visits.visits(query);
  }
};

export const adminPageLoad = (page: AdminPage) => async ({ parent, url }: { parent: () => Promise<{ range: StatsRange }>; url: URL }) => {
  const { range } = await parent();

  return loadAdminPage(page, range, { stats: statsDb, insights: insightsDb, growth: growthDb, billing: liveBilling, projects: projectsDb, traffic: liveTraffic, search: url.search, now: new Date() });
};
