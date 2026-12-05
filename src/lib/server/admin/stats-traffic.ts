import { ADMIN_HOME, adminHref } from '$lib/admin/pages';
import { shiftDay, type StatsRange } from './stats-range';
import { SITES, TRAFFIC_TOKEN_ENV, Site } from './traffic-sites';
import { TrafficStatus, type TrafficDim, type TrafficResult, type TrafficRow, type TrafficSource } from './traffic-vercel';

export const TRAFFIC_HREF = `${ADMIN_HOME}/traffic`;

export type Weekly = { day: string; visitors: number; pageviews: number }[];

export type LastWeek = { visitors: number; pageviews: number; visitorsChange: number | null; pageviewsChange: number | null };

type Ranked = { name: string; visitors: number; pageviews: number };

type SiteView = {
  id: Site;
  label: string;
  href: string;
  state: TrafficStatus.Ok | TrafficStatus.Disabled | TrafficStatus.Failed;
  weeks: Weekly;
  last: LastWeek | null;
};

type Selected = SiteView & { pages: Ranked[] | null; referrers: Ranked[] | null; countries: { country: string; installs: number; share: number }[] | null; devices: Ranked[] | null };

export type TrafficData = { status: 'no-token'; envVar: string } | { status: 'ok'; selected: Selected; sites: SiteView[]; combined: { weeks: Weekly; last: LastWeek } };

const MIN_WEEKS = 12;
const DAYS_PER_WEEK = 7;
const LAST_DAY_OF_WEEK = DAYS_PER_WEEK - 1;
const MONDAY_OFFSET = 6;
const PERCENT = 100;
const TOP_LIMIT = 10;
const DIRECT = 'Direct';
const UNKNOWN = 'Unknown';
const SITE_PARAM = 'site';
const START_OF_DAY = 'T00:00:00.000Z';
const END_OF_DAY = 'T23:59:59.999Z';
const DAY_LENGTH = 10;

const LISTS = { pages: 'requestPath', referrers: 'referrerHostname', countries: 'country', devices: 'deviceType' } as const satisfies Record<string, TrafficDim>;

const NAMES: Partial<Record<TrafficDim, (key: string) => string>> = { referrerHostname: (key) => key || DIRECT };

const weekStart = (day: string) => shiftDay(day, -((new Date(day).getUTCDay() + MONDAY_OFFSET) % DAYS_PER_WEEK));

function chartWeeks(range: StatsRange) {
  const last = weekStart(range.to);
  const first = [weekStart(range.from), shiftDay(last, -(MIN_WEEKS - 1) * DAYS_PER_WEEK)].sort()[0];
  const weeks: string[] = [];

  for (let day = first; day <= last; day = shiftDay(day, DAYS_PER_WEEK)) {
    weeks.push(day);
  }

  return weeks;
}

const weeklyOf = (grid: string[], rows: TrafficRow[]): Weekly => {
  const byDay = new Map(rows.map((row) => [row.key.slice(0, DAY_LENGTH), row]));

  return grid.map((day) => ({ day, visitors: byDay.get(day)?.visitors ?? 0, pageviews: byDay.get(day)?.pageviews ?? 0 }));
};

const change = (now: number, before: number) => (before === 0 ? null : Math.round(((now - before) / before) * PERCENT));

function lastWeek(weeks: Weekly, range: StatsRange): LastWeek {
  const full = weeks.filter((week) => shiftDay(week.day, LAST_DAY_OF_WEEK) <= range.to);
  const now = full.at(-1) ?? { visitors: 0, pageviews: 0 };
  const before = full.at(-2);

  return {
    visitors: now.visitors,
    pageviews: now.pageviews,
    visitorsChange: before ? change(now.visitors, before.visitors) : null,
    pageviewsChange: before ? change(now.pageviews, before.pageviews) : null
  };
}

function combine(grid: string[], all: Weekly[]): Weekly {
  return grid.map((day, index) => ({
    day,
    visitors: all.reduce((sum, weeks) => sum + weeks[index].visitors, 0),
    pageviews: all.reduce((sum, weeks) => sum + weeks[index].pageviews, 0)
  }));
}

function siteHref(search: string, id: Site) {
  const base = adminHref(TRAFFIC_HREF, search);

  return `${base}${base.includes('?') ? '&' : '?'}${SITE_PARAM}=${id}`;
}

function ranked(dim: TrafficDim, result: TrafficResult): Ranked[] | null {
  if (result.status !== TrafficStatus.Ok) {
    return null;
  }

  const name = NAMES[dim] ?? ((key: string) => key || UNKNOWN);

  return result.rows.map((row) => ({ name: name(row.key), visitors: row.visitors, pageviews: row.pageviews }));
}

function countries(rows: Ranked[] | null) {
  const total = (rows ?? []).reduce((sum, row) => sum + row.visitors, 0);

  return rows?.map((row) => ({ country: row.name, installs: row.visitors, share: Math.round((row.visitors / total) * PERCENT) })) ?? null;
}

async function lists(source: TrafficSource, projectId: string, range: StatsRange) {
  const since = `${range.from}${START_OF_DAY}`;
  const until = `${range.to}${END_OF_DAY}`;
  const entries = Object.entries(LISTS);
  const results = await Promise.all(entries.map(([, by]) => source.visits({ projectId, by, since, until, limit: TOP_LIMIT })));
  const own = Object.fromEntries(entries.map(([name, by], index) => [name, ranked(by, results[index])]));

  return { pages: own.pages, referrers: own.referrers, countries: countries(own.countries), devices: own.devices };
}

const EMPTY_LISTS = { pages: null, referrers: null, countries: null, devices: null };

export async function loadTraffic(source: TrafficSource, range: StatsRange, search: string): Promise<TrafficData> {
  const grid = chartWeeks(range);
  const since = `${grid[0]}${START_OF_DAY}`;
  const until = `${range.to}${END_OF_DAY}`;
  const results = await Promise.all(SITES.map((site) => source.visits({ projectId: site.projectId, by: 'week', since, until })));

  if (results.every((result) => result.status === TrafficStatus.NoToken)) {
    return { status: 'no-token', envVar: TRAFFIC_TOKEN_ENV };
  }

  const sites: SiteView[] = SITES.map((site, index) => {
    const result = results[index];
    const weeks = result.status === TrafficStatus.Ok ? weeklyOf(grid, result.rows) : [];
    const state = result.status === TrafficStatus.Ok || result.status === TrafficStatus.Disabled ? result.status : TrafficStatus.Failed;

    return { id: site.id, label: site.label, href: siteHref(search, site.id), state, weeks, last: weeks.length ? lastWeek(weeks, range) : null };
  });

  const wanted = new URLSearchParams(search).get(SITE_PARAM);
  const chosen = sites.find((site) => site.id === wanted) ?? sites[0];
  const own = chosen.state === TrafficStatus.Ok ? await lists(source, SITES.find((site) => site.id === chosen.id)!.projectId, range) : EMPTY_LISTS;
  const combinedWeeks = combine(grid, sites.filter((site) => site.weeks.length).map((site) => site.weeks));

  return { status: 'ok', selected: { ...chosen, ...own }, sites, combined: { weeks: combinedWeeks, last: lastWeek(combinedWeeks, range) } };
}
