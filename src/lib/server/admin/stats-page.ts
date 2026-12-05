import { AdminExtra, pageEntry, type AdminPage } from '$lib/admin/pages';
import { billingMetrics, type BillingSource } from './billing-metrics';
import { loadInsights, type InsightsSource } from './stats-insights';
import { ADOPTION_METRICS, GROWTH_METRICS, GrowthMetric, NOT_TRACKED, REACH_METRICS, loadGrowth, type GrowthSource } from './stats-growth';
import { loadProjects, type ProjectsSource } from './stats-projects';
import type { StatsRange } from './stats-range';
import { loadTraffic } from './stats-traffic';
import type { TrafficSource } from './traffic-vercel';
import { loadStats, type StatsSource } from './stats';

export type PageSources = { stats: StatsSource; insights: InsightsSource; growth: GrowthSource; billing: BillingSource; projects: ProjectsSource; traffic: TrafficSource; search: string; now: Date };

async function billing(source: BillingSource, range: StatsRange, now: Date) {
  try {
    return billingMetrics(await source.snapshot(), range, now);
  } catch (error) {
    console.error('admin stats: billing failed', error);
    return null;
  }
}

async function traffic(sources: PageSources, range: StatsRange) {
  try {
    return await loadTraffic(sources.traffic, range, sources.search);
  } catch (error) {
    console.error('admin stats: traffic failed', error);
    return null;
  }
}

async function reach(source: GrowthSource, range: StatsRange) {
  const results = await loadGrowth(source, REACH_METRICS, range);
  if (results.some((result) => result.series === null)) {
    return null;
  }

  const everOf = (metric: GrowthMetric) => results.find((result) => result.metric === metric)?.ever ?? 0;

  return { installs: everOf(GrowthMetric.Installs), devices: everOf(GrowthMetric.Devices) };
}

export async function loadAdminPage(page: AdminPage, range: StatsRange, sources: PageSources) {
  const { stats, extras } = pageEntry(page);
  const wants = (extra: AdminExtra) => extras.includes(extra);

  const [own, insights, growth, adoption, bill, projects, reached, visits] = await Promise.all([
    loadStats(sources.stats, stats),
    wants(AdminExtra.Insights) ? loadInsights(sources.insights, range, sources.now) : null,
    wants(AdminExtra.Growth) ? loadGrowth(sources.growth, GROWTH_METRICS, range) : null,
    wants(AdminExtra.Adoption) ? loadGrowth(sources.growth, ADOPTION_METRICS, range) : null,
    wants(AdminExtra.Billing) ? billing(sources.billing, range, sources.now) : null,
    wants(AdminExtra.Projects) ? loadProjects(sources.projects) : null,
    wants(AdminExtra.Reach) ? reach(sources.growth, range) : null,
    wants(AdminExtra.Traffic) ? traffic(sources, range) : null
  ]);

  return { ...own, insights, growth, adoption, notTracked: adoption ? NOT_TRACKED : null, billing: bill, projects, reach: reached, traffic: visits };
}
