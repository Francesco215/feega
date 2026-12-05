import { isoDay, shiftDay, type StatsRange } from './stats-range';

export type ActivityRow = { install_id: string; created_at: string; country: string | null };
export type InsightsSource = { activity: (sinceDay: string) => Promise<ActivityRow[]> };

type Install = { first: string; days: Set<string>; country: string | null; lastSeen: string };

const PERCENT = 100;
const LOOKBACK_DAYS = 30;
const RETENTION_DAYS = 30;
const COHORT_WEEKS = 4;
const DAYS_PER_WEEK = 7;
const ACTIVE_NOW_MINUTES = 5;
const SERIES_MINUTES = 30;
const MS_PER_MINUTE = 60_000;
const TOP_COUNTRIES = 15;
const UNKNOWN = 'Unknown';

const day = (iso: string) => iso.slice(0, 10);

const percent = (count: number, total: number) => (total === 0 ? 0 : Math.round((count / total) * PERCENT));

const weekStart = (value: string) => {
  const weekday = (new Date(value).getUTCDay() + 6) % DAYS_PER_WEEK;
  return shiftDay(value, -weekday);
};

function installsOf(rows: ActivityRow[]) {
  const installs = new Map<string, Install>();

  for (const { install_id, created_at, country } of rows) {
    const date = day(created_at);
    const own = installs.get(install_id) ?? { first: date, days: new Set<string>(), country, lastSeen: created_at };
    own.days.add(date);
    own.first = date < own.first ? date : own.first;
    if (created_at >= own.lastSeen) {
      own.lastSeen = created_at;
      own.country = country;
    }
    installs.set(install_id, own);
  }

  return installs;
}

const inRange = (date: string, range: StatsRange) => date >= range.from && date <= range.to;

function countries(installs: Map<string, Install>, range: StatsRange) {
  const seen = [...installs.values()].filter((install) => [...install.days].some((date) => inRange(date, range)));
  const byCountry = new Map<string, number>();

  for (const install of seen) {
    const country = install.country ?? UNKNOWN;
    byCountry.set(country, (byCountry.get(country) ?? 0) + 1);
  }

  return [...byCountry]
    .map(([country, count]) => ({ country, installs: count, share: percent(count, seen.length) }))
    .sort((a, b) => b.installs - a.installs || a.country.localeCompare(b.country))
    .slice(0, TOP_COUNTRIES);
}

function activeNow(rows: ActivityRow[], now: Date) {
  const since = now.getTime() - ACTIVE_NOW_MINUTES * MS_PER_MINUTE;
  const count = new Set(rows.filter((row) => Date.parse(row.created_at) >= since).map((row) => row.install_id)).size;
  const buckets = Array.from({ length: SERIES_MINUTES }, () => new Set<string>());

  for (const { install_id, created_at } of rows) {
    const minutesAgo = Math.floor((now.getTime() - Date.parse(created_at)) / MS_PER_MINUTE);
    if (minutesAgo >= 0 && minutesAgo < SERIES_MINUTES) {
      buckets[SERIES_MINUTES - 1 - minutesAgo].add(install_id);
    }
  }

  return { count, series: buckets.map((bucket) => bucket.size) };
}

const newInstalls = (installs: Map<string, Install>, range: StatsRange) => [...installs.values()].filter((install) => inRange(install.first, range));

function dailyRetention(installs: Map<string, Install>, range: StatsRange, today: string) {
  const cohort = newInstalls(installs, range);

  return Array.from({ length: RETENTION_DAYS }, (_, index) => {
    const offset = index + 1;
    const eligible = cohort.filter((install) => shiftDay(install.first, offset) <= today);
    const retained = eligible.filter((install) => install.days.has(shiftDay(install.first, offset))).length;

    return { day: offset, eligible: eligible.length, retained, rate: percent(retained, eligible.length) };
  });
}

function weeklyCohorts(installs: Map<string, Install>, range: StatsRange, today: string) {
  const cohort = newInstalls(installs, range);
  const weeks: string[] = [];

  for (let week = weekStart(range.from); week <= range.to; week = shiftDay(week, DAYS_PER_WEEK)) {
    weeks.push(week);
  }

  return weeks.map((week) => {
    const own = cohort.filter((install) => weekStart(install.first) === week);
    const cells = Array.from({ length: COHORT_WEEKS }, (_, index) => {
      const start = shiftDay(week, (index + 1) * DAYS_PER_WEEK);
      const end = shiftDay(start, DAYS_PER_WEEK - 1);
      if (end > today || own.length === 0) {
        return { week: index + 1, rate: null };
      }

      const active = own.filter((install) => [...install.days].some((date) => date >= start && date <= end)).length;
      return { week: index + 1, rate: percent(active, own.length) };
    });

    return { week, installs: own.length, cells };
  });
}

export async function loadInsights(source: InsightsSource, range: StatsRange, now: Date) {
  try {
    const rows = await source.activity(shiftDay(range.from, -LOOKBACK_DAYS));
    const installs = installsOf(rows);
    const today = isoDay(now);

    return {
      range,
      countries: countries(installs, range),
      activeNow: activeNow(rows, now),
      dailyRetention: dailyRetention(installs, range, today),
      weeklyCohorts: weeklyCohorts(installs, range, today)
    };
  } catch (error) {
    console.error('admin stats: insights failed', error);
    return null;
  }
}
