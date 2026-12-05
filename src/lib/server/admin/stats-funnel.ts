import { buildFunnel, type FunnelFilters } from '$lib/admin/funnel';
import type { StatsRange } from './stats-range';
import { included, internalState, type UsageRowSource } from './usage-rows';

export const parseFunnelFilters = (params: URLSearchParams): FunnelFilters => ({
  surface: params.get('surface') ?? '',
  os: params.get('os') ?? '',
  framework: params.get('framework') ?? ''
});

export async function loadFunnel(source: UsageRowSource, range: StatsRange, params: URLSearchParams) {
  const filters = parseFunnelFilters(params);
  const rows = await included(source, await source.since(range.from), params);

  return { funnel: buildFunnel(rows, range, filters), filters, internal: internalState(params) };
}
