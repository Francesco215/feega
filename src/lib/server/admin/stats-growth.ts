import { eachDay, type StatsRange } from './stats-range';

export enum GrowthMetric {
  Installs = 'installs',
  Devices = 'devices',
  Users = 'users',
  Teams = 'teams',
  RelayShares = 'relayShares',
  Collaborations = 'collaborations',
  CloudProjects = 'cloudProjects',
  FirstEdits = 'firstEdits',
  SignIns = 'signIns',
  GithubConnections = 'githubConnections'
}

export type Entity = { key: string; at: string };
export type GrowthSource = { times: (metric: GrowthMetric) => Promise<Entity[]> };
export type GrowthPoint = { day: string; count: number; total: number };
export type GrowthResult = { metric: GrowthMetric; ever: number; inRange: number; series: GrowthPoint[] | null };

export const GROWTH_METRICS = [GrowthMetric.Installs, GrowthMetric.Devices, GrowthMetric.Users, GrowthMetric.Teams];

export const REACH_METRICS = [GrowthMetric.Installs, GrowthMetric.Devices];

export const ADOPTION_METRICS = [
  GrowthMetric.RelayShares,
  GrowthMetric.Collaborations,
  GrowthMetric.CloudProjects,
  GrowthMetric.FirstEdits,
  GrowthMetric.SignIns,
  GrowthMetric.GithubConnections
];

export const NOT_TRACKED = [
  { label: 'Pull requests or commits made from Feega', event: 'pr_created, sent from the extension when Feega opens a pull request or commits' },
  { label: 'Pro subscription start date', event: 'subscription_started, written by the Stripe webhook with the org and the plan' },
  { label: 'Opened a Cloud project (per person)', event: 'cloud_project_opened, with the user, when a Cloud project is opened' }
];

const DAY_LENGTH = 10;

function firstDays(entities: Entity[]) {
  const first = new Map<string, string>();

  for (const { key, at } of entities) {
    const day = at.slice(0, DAY_LENGTH);
    const known = first.get(key);
    if (known === undefined || day < known) {
      first.set(key, day);
    }
  }

  return [...first.values()];
}

function seriesOf(days: string[], range: StatsRange) {
  const perDay = new Map<string, number>();
  let before = 0;

  for (const day of days) {
    if (day < range.from) {
      before++;
    } else {
      perDay.set(day, (perDay.get(day) ?? 0) + 1);
    }
  }

  let total = before;
  return eachDay(range.from, range.to).map((day) => {
    const count = perDay.get(day) ?? 0;
    total += count;
    return { day, count, total };
  });
}

async function one(source: GrowthSource, metric: GrowthMetric, range: StatsRange): Promise<GrowthResult> {
  try {
    const days = firstDays(await source.times(metric));
    const series = seriesOf(days, range);

    return { metric, ever: days.length, inRange: series.reduce((sum, point) => sum + point.count, 0), series };
  } catch (error) {
    console.error(`admin stats: ${metric} failed`, error);
    return { metric, ever: 0, inRange: 0, series: null };
  }
}

export const loadGrowth = (source: GrowthSource, metrics: GrowthMetric[], range: StatsRange) => Promise.all(metrics.map((metric) => one(source, metric, range)));
