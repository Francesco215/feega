import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_FILTERS, rpcArgs } from '$lib/admin/retention-filters';
import { GrowthMetric } from './stats-growth';
import { sqlGrowth, sqlInsights, sqlProjects, type Rpc } from './stats-sql';

const RANGE = { preset: '7d', from: '2026-11-29', to: '2026-12-05' } as const;

describe('sql insights', () => {
  it('asks active now for the 30 minutes ending at now', async () => {
    const rpc = vi.fn().mockResolvedValue({ count: 1, minutes: [] });

    await sqlInsights(rpc).activeNow(new Date('2026-12-05T10:00:00Z'));

    expect(rpc).toHaveBeenCalledWith('admin_active_now', { p_now: '2026-12-05T10:00:00.000Z' });
  });

  it('asks countries for the range only', async () => {
    const rpc = vi.fn().mockResolvedValue([]);

    await sqlInsights(rpc).countries(RANGE);

    expect(rpc).toHaveBeenCalledWith('admin_countries', { p_from: '2026-11-29', p_to: '2026-12-05' });
  });

  it('asks the filtered cohorts for the range, today and the filters', async () => {
    const rpc = vi.fn().mockResolvedValue({ firsts: [], retained: [], weekActive: [] });

    const result = await sqlInsights(rpc).cohorts(RANGE, '2026-12-05', DEFAULT_FILTERS);

    expect(rpc).toHaveBeenCalledWith('admin_retention_v2', { p_from: '2026-11-29', p_to: '2026-12-05', p_today: '2026-12-05', ...rpcArgs(DEFAULT_FILTERS) });
    expect(result).toEqual({ raw: { firsts: [], retained: [], weekActive: [] }, filters: DEFAULT_FILTERS, extended: true });
  });

  describe('while the filtered function is missing', () => {
    const MISSING = { code: 'PGRST202' };
    const raw = { firsts: [{ day: '2026-12-01', installs: 1 }], retained: [], weekActive: [] };
    const filtered = { ...DEFAULT_FILTERS, entry: 'edit' };
    const legacyOnly = () => vi.fn(async (fn: string) => (fn === 'admin_retention_v2' ? Promise.reject(MISSING) : raw));

    it('answers with the legacy function and the default filters', async () => {
      const rpc = legacyOnly();

      const result = await sqlInsights(rpc as unknown as Rpc).cohorts(RANGE, '2026-12-05', filtered);

      expect(rpc).toHaveBeenLastCalledWith('admin_retention', { p_from: '2026-11-29', p_to: '2026-12-05', p_today: '2026-12-05' });
      expect(result).toEqual({ raw, filters: DEFAULT_FILTERS, extended: false });
    });

    it('stops asking for the missing function once it is known gone', async () => {
      const rpc = legacyOnly();
      const source = sqlInsights(rpc as unknown as Rpc);

      await source.cohorts(RANGE, '2026-12-05', filtered);
      await source.cohorts(RANGE, '2026-12-05', filtered);

      expect(rpc.mock.calls.filter(([fn]) => fn === 'admin_retention_v2')).toHaveLength(1);
    });

    it('lets any other failure through', async () => {
      const rpc = vi.fn().mockRejectedValue(new Error('timeout'));

      await expect(sqlInsights(rpc).cohorts(RANGE, '2026-12-05', filtered)).rejects.toThrow('timeout');
    });
  });
});

describe('sql growth', () => {
  it('maps the rows of one metric to day counts', async () => {
    const rpc = vi.fn().mockResolvedValue([{ day: '2026-12-01', installs: 4 }]);

    expect(await sqlGrowth(rpc).firstDays(GrowthMetric.RelayShares)).toEqual([{ day: '2026-12-01', count: 4 }]);
    expect(rpc).toHaveBeenCalledWith('admin_growth_first_days', { p_metric: 'relayShares' });
  });
});

describe('sql projects', () => {
  it('shapes the summary the function returns', async () => {
    const rpc = vi.fn().mockResolvedValue({ empty: false, installs: 2, devices: 1, counts: [{ dim: 'frameworks', value: 'next', installs: 2 }], perInstall: [], publicRepos: [] });

    const data = await sqlProjects(rpc).summary();

    expect(rpc).toHaveBeenCalledWith('admin_projects_summary');
    expect(data.frameworks).toEqual([{ value: 'next', installs: 2 }]);
  });
});
