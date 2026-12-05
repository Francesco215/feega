import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminPage } from '$lib/admin/pages';
import { loadAdminPage } from './stats-page';
import { parseRange } from './stats-range';
import { TrafficStatus } from './traffic-vercel';

const NOW = new Date('2026-12-05T10:00:00Z');

const source = {
  weekly: vi.fn(),
  retention: vi.fn(),
  funnel: vi.fn(),
  signups: vi.fn(),
  active: vi.fn(),
  onboarding: vi.fn(),
  features: vi.fn(),
  agents: vi.fn(),
  errors: vi.fn(),
  frameworks: vi.fn(),
  surfaces: vi.fn(),
  bySurface: vi.fn(),
  diffs: vi.fn(),
  editDims: vi.fn(),
  engagement: vi.fn()
};
const insightsSource = { activity: vi.fn() };
const growthSource = { times: vi.fn() };
const billingSource = { snapshot: vi.fn() };
const projectsSource = { events: vi.fn() };
const trafficSource = { visits: vi.fn() };

const SIGNUPS = [{ week: '2026-11-16', total: 7, confirmed: 5 }];
const FUNNEL = [
  { step: 'first_seen', installs: 20 },
  { step: 'project_detected', installs: 10 },
  { step: 'first_edit', installs: 5 },
  { step: 'returned_7d', installs: 1 }
];

const run = (page: AdminPage, query = '') => loadAdminPage(page, parseRange(new URLSearchParams(query), NOW), { stats: source, insights: insightsSource, growth: growthSource, billing: billingSource, projects: projectsSource, traffic: trafficSource, search: query, now: NOW }) as Promise<any>;

beforeEach(() => {
  source.weekly.mockReset().mockResolvedValue([{ week: '2026-11-16', editor: 'cursor', installs: 4 }]);
  source.retention.mockReset().mockResolvedValue([{ cohort: '2026-11-02', installs: 10, w1: 5, w2: 3, w4: 2, w8: 0 }]);
  source.funnel.mockReset().mockResolvedValue(FUNNEL);
  source.signups.mockReset().mockResolvedValue(SIGNUPS);
  source.active.mockReset().mockResolvedValue({ day: [{ period: '2026-11-24', installs: 18, signed_in: 4, anonymous: 14 }], week: [{ period: '2026-11-23', installs: 22, signed_in: 5, anonymous: 17 }] });
  source.onboarding.mockReset().mockResolvedValue([]);
  source.features.mockReset().mockResolvedValue([{ event: 'library_insert', events: 7, installs: 3 }]);
  source.agents.mockReset().mockResolvedValue([]);
  source.errors.mockReset().mockResolvedValue([]);
  source.frameworks.mockReset().mockResolvedValue([{ framework: 'next', styling: 'tailwind', installs: 6 }]);
  source.surfaces.mockReset().mockResolvedValue([]);
  source.bySurface.mockReset().mockResolvedValue([
    { editor: 'vscode', installs: 7, active_7d: 3 },
    { editor: 'cursor', installs: 1, active_7d: 1 },
    { editor: 'npx', installs: 60, active_7d: 20 },
    { editor: 'desktop', installs: 11, active_7d: 5 }
  ]);
  source.diffs.mockReset().mockResolvedValue([{ day: '2026-11-24', diffs: 40, manual: 30, ai: 10, reverted: 4, lines_added: 90, lines_removed: 30 }]);
  source.engagement.mockReset().mockResolvedValue([{ week: '2026-11-23', active: 80, returning_installs: 20, edits: 200, editors: 25 }]);
  source.editDims.mockReset().mockResolvedValue([
    { dim: 'prop_category', value: 'spacing', diffs: 12 },
    { dim: 'prop_category', value: 'color', diffs: 30 },
    { dim: 'target', value: 'text', diffs: 5 }
  ]);
  insightsSource.activity.mockReset().mockResolvedValue([{ install_id: 'a', created_at: NOW.toISOString(), country: 'IT' }]);
  growthSource.times.mockReset().mockResolvedValue([{ key: 'a', at: '2026-12-03T10:00:00+00:00' }]);
  projectsSource.events.mockReset().mockResolvedValue([]);
  trafficSource.visits.mockReset().mockResolvedValue({ status: TrafficStatus.Disabled });
  billingSource.snapshot.mockReset().mockResolvedValue({ currency: 'eur', subscriptions: [], paidInvoices: [], failedPayments: [], refunds: [] });
});

describe('loading only what a page shows', () => {
  it('asks the source for the blocks of that page and nothing else', async () => {
    await run(AdminPage.Growth);

    expect(source.signups).toHaveBeenCalled();
    expect(source.weekly).not.toHaveBeenCalled();
    expect(source.active).not.toHaveBeenCalled();
    expect(insightsSource.activity).not.toHaveBeenCalled();
    expect(billingSource.snapshot).not.toHaveBeenCalled();
    expect(trafficSource.visits).not.toHaveBeenCalled();
  });

  it('reads the activity only for the pages that chart it', async () => {
    await run(AdminPage.Geography);

    expect(insightsSource.activity).toHaveBeenCalled();
    expect(source.signups).not.toHaveBeenCalled();
  });
});

describe('overview', () => {
  it('derives weekly returning share and edits per active install', async () => {
    const data = await run(AdminPage.Overview);

    expect(data.engagement).toEqual([{ week: '2026-11-23', active: 80, returning_installs: 20, returningShare: 25, edits: 200, editors: 25, editsPerInstall: 2.5 }]);
  });

  it('counts active installs on any event, split anonymous and signed in', async () => {
    const data = await run(AdminPage.Overview);

    expect(data.active.day[0]).toEqual({ period: '2026-11-24', installs: 18, signed_in: 4, anonymous: 14 });
    expect(data.active.week[0].installs).toBe(22);
  });

  it('adds the active now count for the requested range', async () => {
    const data = await run(AdminPage.Overview, 'range=7d');

    expect(data.insights.range.preset).toBe('7d');
    expect(data.insights.activeNow.count).toBe(1);
  });
});

describe('geography and realtime', () => {
  it('shows countries and retention for the range', async () => {
    const data = await run(AdminPage.Geography);

    expect(data.insights.countries).toEqual([{ country: 'IT', installs: 1, share: 100 }]);
    expect(data.insights.dailyRetention).toHaveLength(30);
  });

  it('shows the rest of the page when the activity read fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    insightsSource.activity.mockRejectedValue(new Error('down'));

    const data = await run(AdminPage.Overview);

    expect(data.insights).toBeNull();
    expect(data.signups).toEqual(SIGNUPS);
    log.mockRestore();
  });
});

describe('retention', () => {
  it('derives retention percentages per weekly cohort and the funnel', async () => {
    const data = await run(AdminPage.Retention);

    expect(data.retention[0]).toMatchObject({ cohort: '2026-11-02', installs: 10, w1: 50, w2: 30, w4: 20, w8: 0 });
    expect(data.funnel).toEqual([
      { step: 'first_seen', installs: 20, percent: 100 },
      { step: 'project_detected', installs: 10, percent: 50 },
      { step: 'first_edit', installs: 5, percent: 25 },
      { step: 'returned_7d', installs: 1, percent: 5 }
    ]);
  });
});

describe('usage', () => {
  it('derives revert rate and manual versus AI share per day', async () => {
    const data = await run(AdminPage.Usage);

    expect(data.diffs[0]).toMatchObject({ day: '2026-11-24', diffs: 40, revertRate: 10, aiShare: 25 });
  });

  it('ranks property categories by diffs', async () => {
    const data = await run(AdminPage.Usage);

    expect(data.editDims.prop_category.map((row: { value: string }) => row.value)).toEqual(['color', 'spacing']);
    expect(data.editDims.target).toEqual([{ value: 'text', diffs: 5 }]);
  });

  it('groups installs and active users into extension, npx and desktop app', async () => {
    const data = await run(AdminPage.Usage);

    expect(data.bySurface).toEqual([
      { surface: 'Desktop app', installs: 11, active_7d: 5 },
      { surface: 'VS Code extension', installs: 8, active_7d: 4 },
      { surface: 'npx feega', installs: 60, active_7d: 20 }
    ]);
  });

  it('shows the other blocks when one fails and logs the failure', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    source.features.mockRejectedValue(new Error('function does not exist'));

    const data = await run(AdminPage.Usage);

    expect(data.features).toBeNull();
    expect(data.weekly).toHaveLength(1);
    expect(data.frameworks).toHaveLength(1);
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});

describe('growth and adoption', () => {
  it('charts installs, devices, users and teams with a series each', async () => {
    const data = await run(AdminPage.Growth, 'range=7d');

    expect(data.growth.map((item: { metric: string }) => item.metric)).toEqual(['installs', 'devices', 'users', 'teams']);
    expect(data.growth[0].series).toHaveLength(7);
    expect(data.signups).toEqual(SIGNUPS);
  });

  it('charts the adoption firsts and lists what is not tracked', async () => {
    const data = await run(AdminPage.Adoption);

    expect(data.adoption.map((item: { metric: string }) => item.metric)).toEqual(['relayShares', 'collaborations', 'cloudProjects', 'firstEdits', 'signIns', 'githubConnections']);
    expect(data.notTracked.length).toBeGreaterThan(0);
  });
});

describe('billing', () => {
  it('works the metrics out of the billing snapshot', async () => {
    const data = await run(AdminPage.Billing, 'range=7d');

    expect(data.billing).toMatchObject({ mrrCents: 0, currency: 'eur' });
    expect(data.billing.revenue).toHaveLength(7);
  });

  it('shows nothing, not a failure page, when Stripe cannot be read', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    billingSource.snapshot.mockRejectedValue(new Error('no key'));

    expect((await run(AdminPage.Billing)).billing).toBeNull();
    log.mockRestore();
  });
});

describe('projects and devices', () => {
  it('loads the projects page from the projects source only', async () => {
    projectsSource.events.mockResolvedValue([{ install_id: 'a', device_id: 'd', event: 'project_detected', created_at: '2026-12-03T10:00:00+00:00', framework: 'next', repo_name: null, repo_hash: null, monorepo: null, typescript: null, node_major: null }]);

    const data = await run(AdminPage.Projects);

    expect(data.projects.frameworks).toEqual([{ value: 'next', installs: 1 }]);
    expect(data.projects.distinct).toEqual({ installs: 1, devices: 1 });
    expect(source.signups).not.toHaveBeenCalled();
    expect(growthSource.times).not.toHaveBeenCalled();
  });

  it('shows an empty projects page before the data exists', async () => {
    const data = await run(AdminPage.Projects);

    expect(data.projects.empty).toBe(true);
  });

  it('reads projects only for the projects page', async () => {
    await run(AdminPage.Overview);

    expect(projectsSource.events).not.toHaveBeenCalled();
  });

  it('counts distinct installs and devices on the overview', async () => {
    growthSource.times.mockImplementation(async (metric: string) => (metric === 'devices' ? [{ key: 'd1', at: '2026-12-03T10:00:00+00:00' }] : [{ key: 'a', at: '2026-12-03T10:00:00+00:00' }, { key: 'b', at: '2026-12-03T10:00:00+00:00' }]));

    const data = await run(AdminPage.Overview);

    expect(data.reach).toEqual({ installs: 2, devices: 1 });
  });

  it('charts devices next to installs on growth', async () => {
    const data = await run(AdminPage.Growth);

    expect(data.growth.map((item: { metric: string }) => item.metric)).toEqual(['installs', 'devices', 'users', 'teams']);
  });
});

describe('traffic', () => {
  it('reads Vercel analytics only for the traffic page', async () => {
    const data = await run(AdminPage.Traffic);

    expect(trafficSource.visits).toHaveBeenCalled();
    expect(data.traffic.status).toBe('ok');
    expect(source.signups).not.toHaveBeenCalled();
  });

  it('shows the rest of the page when the traffic read breaks', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    trafficSource.visits.mockRejectedValue(new Error('down'));

    const data = await run(AdminPage.Traffic);

    expect(data.traffic).toBeNull();
    log.mockRestore();
  });
});
