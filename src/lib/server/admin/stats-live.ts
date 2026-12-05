import { stripe } from '$lib/server/stripe';
import type { AdminPage } from '$lib/admin/pages';
import type { BillingSource } from './billing-metrics';
import { stripeBilling, type StripeReader } from './billing-stripe';
import { growthDb } from './growth-db';
import { loadAdminPage } from './stats-page';
import { insightsDb, statsDb } from './stats-db';
import { projectsDb } from './projects-db';
import type { StatsRange } from './stats-range';

let reader: BillingSource | null = null;

const liveBilling: BillingSource = {
  snapshot: () => {
    reader ??= stripeBilling(stripe() as unknown as StripeReader);
    return reader.snapshot();
  }
};

export const adminPageLoad = (page: AdminPage) => async ({ parent }: { parent: () => Promise<{ range: StatsRange }> }) => {
  const { range } = await parent();

  return loadAdminPage(page, range, { stats: statsDb, insights: insightsDb, growth: growthDb, billing: liveBilling, projects: projectsDb, now: new Date() });
};
