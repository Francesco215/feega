import { DEFAULT_FILTERS, rpcArgs } from '$lib/admin/retention-filters';
import { isMissingFunction } from './fallback';
import type { GrowthMetric, GrowthSource } from './stats-growth';
import type { ActiveNowRaw, CohortRaw, CohortResult, CountryRaw, InsightsSource } from './stats-insights';
import { projectsFromSummary, type ProjectsSource, type ProjectsSummary } from './stats-projects';

export type Rpc = <T>(fn: string, args?: Record<string, unknown>) => Promise<T>;

export const sqlInsights = (rpc: Rpc): InsightsSource => {
  let filteredGone = false;

  return {
    activeNow: (now) => rpc<ActiveNowRaw>('admin_active_now', { p_now: now.toISOString() }),
    countries: (range) => rpc<CountryRaw[]>('admin_countries', { p_from: range.from, p_to: range.to }),
    cohorts: async (range, today, filters): Promise<CohortResult> => {
      const window = { p_from: range.from, p_to: range.to, p_today: today };

      if (!filteredGone) {
        try {
          return { raw: await rpc<CohortRaw>('admin_retention_v2', { ...window, ...rpcArgs(filters) }), filters, extended: true };
        } catch (error) {
          if (!isMissingFunction(error)) {
            throw error;
          }

          filteredGone = true;
        }
      }

      return { raw: await rpc<CohortRaw>('admin_retention', window), filters: DEFAULT_FILTERS, extended: false };
    }
  };
};

export const sqlGrowth = (rpc: Rpc): GrowthSource => ({
  firstDays: async (metric: GrowthMetric) => {
    const rows = await rpc<{ day: string; installs: number }[]>('admin_growth_first_days', { p_metric: metric });
    return rows.map((row) => ({ day: row.day, count: row.installs }));
  }
});

export const sqlProjects = (rpc: Rpc): ProjectsSource => ({
  summary: async () => projectsFromSummary(await rpc<ProjectsSummary>('admin_projects_summary'))
});
