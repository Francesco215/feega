import { describe, expect, it, vi } from 'vitest';
import { GrowthMetric } from './stats-growth';
import { sqlGrowth, sqlInsights, sqlProjects } from './stats-sql';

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

  it('asks the cohorts for the range and today', async () => {
    const rpc = vi.fn().mockResolvedValue({ firsts: [], retained: [], weekActive: [] });

    await sqlInsights(rpc).cohorts(RANGE, '2026-12-05');

    expect(rpc).toHaveBeenCalledWith('admin_retention', { p_from: '2026-11-29', p_to: '2026-12-05', p_today: '2026-12-05' });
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
