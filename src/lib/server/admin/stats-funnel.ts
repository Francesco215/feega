import { buildFunnel, type FunnelFilters } from '$lib/admin/funnel';
import type { StatsRange } from './stats-range';
import { included, type UsageRowSource } from './usage-rows';

export const parseFunnelFilters = (params: URLSearchParams): FunnelFilters => ({
  surface: params.get('surface') ?? '',
  os: params.get('os') ?? '',
  framework: params.get('framework') ?? ''
});

export async function loadFunnel(source: UsageRowSource, range: StatsRange, params: URLSearchParams) {
  const filters = parseFunnelFilters(params);
  const rows = included(await source.since(range.from));

  return { funnel: buildFunnel(rows, range, filters), filters };
}
