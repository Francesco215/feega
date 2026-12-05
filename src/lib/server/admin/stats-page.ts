import { AdminExtra, pageEntry, type AdminPage } from '$lib/admin/pages';
import { billingMetrics, type BillingSource } from './billing-metrics';
import { loadInsights, type InsightsSource } from './stats-insights';
import { ADOPTION_METRICS, GROWTH_METRICS, NOT_TRACKED, loadGrowth, type GrowthSource } from './stats-growth';
import type { StatsRange } from './stats-range';
import { loadStats, type StatsSource } from './stats';

export type PageSources = { stats: StatsSource; insights: InsightsSource; growth: GrowthSource; billing: BillingSource; now: Date };

async function billing(source: BillingSource, range: StatsRange, now: Date) {
  try {
    return billingMetrics(await source.snapshot(), range, now);
  } catch (error) {
    console.error('admin stats: billing failed', error);
    return null;
  }
}

export async function loadAdminPage(page: AdminPage, range: StatsRange, sources: PageSources) {
  const { stats, extras } = pageEntry(page);
  const wants = (extra: AdminExtra) => extras.includes(extra);

  const [own, insights, growth, adoption, bill] = await Promise.all([
    loadStats(sources.stats, stats),
    wants(AdminExtra.Insights) ? loadInsights(sources.insights, range, sources.now) : null,
    wants(AdminExtra.Growth) ? loadGrowth(sources.growth, GROWTH_METRICS, range) : null,
    wants(AdminExtra.Adoption) ? loadGrowth(sources.growth, ADOPTION_METRICS, range) : null,
    wants(AdminExtra.Billing) ? billing(sources.billing, range, sources.now) : null
  ]);

  return { ...own, insights, growth, adoption, notTracked: adoption ? NOT_TRACKED : null, billing: bill };
}
