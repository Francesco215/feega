import { describe, expect, it, vi } from 'vitest';
import { loadTraffic } from './stats-traffic';
import { parseRange } from './stats-range';
import { SITES } from './traffic-sites';
import { TrafficStatus, type TrafficQuery, type TrafficResult, type TrafficSource } from './traffic-vercel';

const NOW = new Date('2026-12-05T10:00:00Z');
const RANGE = parseRange(new URLSearchParams('range=30d'), NOW);

const ok = (rows: [string, number, number][]): TrafficResult => ({ status: TrafficStatus.Ok, rows: rows.map(([key, visitors, pageviews]) => ({ key, visitors, pageviews })) });

const project = (id: string) => SITES.find((site) => site.id === id)!.projectId;

type Answer = (query: TrafficQuery) => TrafficResult;

function source(answers: Record<string, Answer>) {
  const visits = vi.fn(async (query: TrafficQuery) => {
    const answer = answers[query.projectId];
    return answer ? answer(query) : { status: TrafficStatus.Disabled as const };
  });

  return { source: { visits } as TrafficSource, visits };
}

const landing = (query: TrafficQuery) => {
  if (query.by === 'week') {
    return ok([
      ['2026-11-16T00:00:00.000Z', 100, 150],
      ['2026-11-23T00:00:00.000Z', 200, 300],
      ['2026-11-30T00:00:00.000Z', 300, 400]
    ]);
  }
  if (query.by === 'requestPath') {
    return ok([['/', 40, 70], ['/pricing', 10, 12]]);
  }
  if (query.by === 'referrerHostname') {
    return ok([['', 30, 40], ['news.ycombinator.com', 20, 25]]);
  }
  if (query.by === 'country') {
    return ok([['IT', 30, 50], ['US', 10, 12]]);
  }

  return ok([['desktop', 35, 60], ['mobile', 15, 22], ['', 1, 1]]);
};

const app = (query: TrafficQuery) => (query.by === 'week' ? ok([['2026-11-23T00:00:00.000Z', 10, 20], ['2026-11-30T00:00:00.000Z', 5, 8]]) : ok([]));

const run = (answers: Record<string, Answer>, search = '') => {
  const { source: traffic, visits } = source(answers);
  const data = loadTraffic(traffic, RANGE, search);

  return { data, visits };
};

describe('traffic weekly chart', () => {
  it('draws twelve weeks ending in the week of the range end, zero where there was no traffic', async () => {
    const { data } = run({ [project('landing')]: landing });
    const { selected } = (await data) as any;

    expect(selected.weeks).toHaveLength(12);
    expect(selected.weeks[0]).toEqual({ day: '2026-09-14', visitors: 0, pageviews: 0 });
    expect(selected.weeks[11]).toEqual({ day: '2026-11-30', visitors: 300, pageviews: 400 });
  });

  it('reaches further back when the range is longer than twelve weeks', async () => {
    const wide = parseRange(new URLSearchParams('range=custom&from=2026-06-01&to=2026-12-05'), NOW);
    const { source: traffic } = source({ [project('landing')]: landing });

    const data = (await loadTraffic(traffic, wide, '')) as any;

    expect(data.selected.weeks[0].day).toBe('2026-06-01');
  });

  it('asks Vercel for the whole chart window in one weekly call per site', async () => {
    const { data, visits } = run({ [project('landing')]: landing });
    await data;

    const weekly = visits.mock.calls.map(([query]) => query).filter((query) => query.by === 'week');
    expect(weekly).toHaveLength(SITES.length);
    expect(weekly[0].since).toBe('2026-09-14T00:00:00.000Z');
    expect(weekly[0].until).toBe('2026-12-05T23:59:59.999Z');
  });
});

describe('week over week', () => {
  it('compares the last full week with the one before, ignoring the partial week in progress', async () => {
    const { data } = run({ [project('landing')]: landing });
    const { selected } = (await data) as any;

    expect(selected.last).toEqual({ visitors: 200, pageviews: 300, visitorsChange: 100, pageviewsChange: 100 });
  });

  it('has no percentage when the week before had no traffic', async () => {
    const { data } = run({ [project('app')]: app }, 'site=app');
    const { selected } = (await data) as any;

    expect(selected.last).toEqual({ visitors: 10, pageviews: 20, visitorsChange: null, pageviewsChange: null });
  });

  it('counts a week as full once the range ends on its Sunday', async () => {
    const sunday = parseRange(new URLSearchParams('range=custom&from=2026-11-01&to=2026-11-29'), NOW);
    const { source: traffic } = source({ [project('landing')]: landing });

    const { selected } = (await loadTraffic(traffic, sunday, '')) as any;

    expect(selected.last).toMatchObject({ visitors: 200, visitorsChange: 100 });
  });
});

describe('combined total', () => {
  it('adds the sites that have analytics, week by week', async () => {
    const { data } = run({ [project('landing')]: landing, [project('app')]: app });
    const { combined } = (await data) as any;

    expect(combined.weeks.at(-1)).toEqual({ day: '2026-11-30', visitors: 305, pageviews: 408 });
    expect(combined.last).toEqual({ visitors: 210, pageviews: 320, visitorsChange: 110, pageviewsChange: 113 });
  });
});

describe('sites', () => {
  it('lists the four sites in order with their state', async () => {
    const { data } = run({ [project('landing')]: landing, [project('app')]: app });
    const { sites } = (await data) as any;

    expect(sites.map((site: any) => [site.id, site.label, site.state])).toEqual([
      ['landing', 'Landing', 'ok'],
      ['app', 'App', 'ok'],
      ['docs', 'Docs', 'disabled'],
      ['blog', 'Blog', 'disabled']
    ]);
  });

  it('links each site, keeping the range', async () => {
    const { data } = run({ [project('landing')]: landing }, 'range=90d&junk=1');
    const { sites } = (await data) as any;

    expect(sites[1].href).toBe('/app/admin/stats/traffic?range=90d&site=app');
  });

  it('selects the landing site unless another is asked for', async () => {
    const { data } = run({ [project('landing')]: landing });
    expect(((await data) as any).selected.id).toBe('landing');

    const other = run({ [project('landing')]: landing }, 'site=nope');
    expect(((await other.data) as any).selected.id).toBe('landing');
  });

  it('shows a disabled site as disabled, with no numbers', async () => {
    const { data } = run({ [project('landing')]: landing }, 'site=docs');
    const { selected } = (await data) as any;

    expect(selected).toMatchObject({ id: 'docs', state: 'disabled', weeks: [], last: null, pages: null });
  });

  it('marks a site whose read failed and keeps the others', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { data } = run({ [project('landing')]: landing, [project('app')]: () => ({ status: TrafficStatus.Failed }) });
    const { sites, combined } = (await data) as any;

    expect(sites[1].state).toBe('failed');
    expect(combined.weeks.at(-1).visitors).toBe(300);
    log.mockRestore();
  });
});

describe('top lists', () => {
  it('ranks pages, referrers, countries and devices for the selected site and range', async () => {
    const { data, visits } = run({ [project('landing')]: landing });
    const { selected } = (await data) as any;

    expect(selected.pages).toEqual([{ name: '/', visitors: 40, pageviews: 70 }, { name: '/pricing', visitors: 10, pageviews: 12 }]);
    expect(selected.referrers[0]).toEqual({ name: 'Direct', visitors: 30, pageviews: 40 });
    expect(selected.countries).toEqual([{ country: 'IT', installs: 30, share: 75 }, { country: 'US', installs: 10, share: 25 }]);
    expect(selected.devices[0]).toEqual({ name: 'desktop', visitors: 35, pageviews: 60 });
    expect(selected.devices[2]).toEqual({ name: 'Unknown', visitors: 1, pageviews: 1 });

    const lists = visits.mock.calls.map(([query]) => query).filter((query) => query.by !== 'week');
    expect(lists).toHaveLength(4);
    expect(lists.every((query) => query.projectId === project('landing') && query.since === `${RANGE.from}T00:00:00.000Z` && query.until === `${RANGE.to}T23:59:59.999Z`)).toBe(true);
  });
});

describe('without a token', () => {
  it('says the token is missing and names the variable', async () => {
    const traffic: TrafficSource = { visits: async () => ({ status: TrafficStatus.NoToken }) };

    const data = (await loadTraffic(traffic, RANGE, '')) as any;

    expect(data).toEqual({ status: 'no-token', envVar: 'VERCEL_ANALYTICS_TOKEN' });
  });
});
