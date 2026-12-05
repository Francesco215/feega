import { DEFAULT_FILTERS, type RetentionFilters } from '$lib/admin/retention-filters';
import { shiftDay, type StatsRange } from './stats-range';

export type ActivityRow = { install_id: string; created_at: string; country: string | null };

export type ActiveNowRaw = { count: number; minutes: { ago: number; installs: number }[] };
export type CountryRaw = { country: string | null; installs: number };
export type CohortRaw = {
  firsts: { day: string; installs: number }[];
  retained: { offset: number; installs: number }[];
  weekActive: { week: string; offset: number; installs: number }[];
};

export type CohortResult = { raw: CohortRaw; filters: RetentionFilters; extended: boolean };

export type InsightsSource = {
  activeNow: (now: Date) => Promise<ActiveNowRaw>;
  countries: (range: StatsRange) => Promise<CountryRaw[]>;
  cohorts: (range: StatsRange, today: string, filters: RetentionFilters) => Promise<CohortResult>;
};

export enum InsightPart {
  ActiveNow = 'activeNow',
  Countries = 'countries',
  Retention = 'retention'
}

export const ALL_PARTS = [InsightPart.ActiveNow, InsightPart.Countries, InsightPart.Retention];

export const PERCENT = 100;
export const LOOKBACK_DAYS = 30;
export const RETENTION_DAYS = 30;
export const COHORT_WEEKS = 4;
export const DAYS_PER_WEEK = 7;
export const ACTIVE_NOW_MINUTES = 5;
export const SERIES_MINUTES = 30;
const TOP_COUNTRIES = 15;
const UNKNOWN = 'Unknown';

export const percent = (count: number, total: number) => (total === 0 ? 0 : Math.round((count / total) * PERCENT));

export const weekStart = (value: string) => {
  const weekday = (new Date(value).getUTCDay() + 6) % DAYS_PER_WEEK;
  return shiftDay(value, -weekday);
};

const EMPTY_ACTIVE_NOW = { count: 0, series: Array.from({ length: SERIES_MINUTES }, () => 0) };

function activeNow(raw: ActiveNowRaw) {
  const series = Array.from({ length: SERIES_MINUTES }, () => 0);

  for (const { ago, installs } of raw.minutes) {
    if (ago >= 0 && ago < SERIES_MINUTES) {
      series[SERIES_MINUTES - 1 - ago] = installs;
    }
  }

  return { count: raw.count, series };
}

function countries(raw: CountryRaw[]) {
  const byCountry = new Map<string, number>();

  for (const { country, installs } of raw) {
    const name = country ?? UNKNOWN;
    byCountry.set(name, (byCountry.get(name) ?? 0) + installs);
  }

  const total = [...byCountry.values()].reduce((sum, count) => sum + count, 0);

  return [...byCountry]
    .map(([country, count]) => ({ country, installs: count, share: percent(count, total) }))
    .sort((a, b) => b.installs - a.installs || a.country.localeCompare(b.country))
    .slice(0, TOP_COUNTRIES);
}

function dailyRetention(raw: CohortRaw, today: string) {
  const retained = new Map(raw.retained.map((row) => [row.offset, row.installs]));

  return Array.from({ length: RETENTION_DAYS }, (_, index) => {
    const offset = index + 1;
    const eligible = raw.firsts.filter((first) => shiftDay(first.day, offset) <= today).reduce((sum, first) => sum + first.installs, 0);
    const kept = retained.get(offset) ?? 0;

    return { day: offset, eligible, retained: kept, rate: percent(kept, eligible) };
  });
}

function weeklyCohorts(raw: CohortRaw, range: StatsRange, today: string) {
  const active = new Map(raw.weekActive.map((row) => [`${row.week}:${row.offset}`, row.installs]));
  const weeks: string[] = [];

  for (let week = weekStart(range.from); week <= range.to; week = shiftDay(week, DAYS_PER_WEEK)) {
    weeks.push(week);
  }

  return weeks.map((week) => {
    const installs = raw.firsts.filter((first) => weekStart(first.day) === week).reduce((sum, first) => sum + first.installs, 0);
    const cells = Array.from({ length: COHORT_WEEKS }, (_, index) => {
      const start = shiftDay(week, (index + 1) * DAYS_PER_WEEK);
      const end = shiftDay(start, DAYS_PER_WEEK - 1);
      if (end > today || installs === 0) {
        return { week: index + 1, rate: null };
      }

      return { week: index + 1, rate: percent(active.get(`${week}:${index + 1}`) ?? 0, installs) };
    });

    return { week, installs, cells };
  });
}

export async function loadInsights(source: InsightsSource, range: StatsRange, now: Date, parts: readonly InsightPart[], filters: RetentionFilters = DEFAULT_FILTERS) {
  try {
    const today = now.toISOString().slice(0, 10);
    const [active, own, cohort] = await Promise.all([
      parts.includes(InsightPart.ActiveNow) ? source.activeNow(now) : null,
      parts.includes(InsightPart.Countries) ? source.countries(range) : null,
      parts.includes(InsightPart.Retention) ? source.cohorts(range, today, filters) : null
    ]);
    const none: CohortRaw = { firsts: [], retained: [], weekActive: [] };

    return {
      range,
      countries: own ? countries(own) : [],
      activeNow: active ? activeNow(active) : EMPTY_ACTIVE_NOW,
      dailyRetention: cohort ? dailyRetention(cohort.raw, today) : dailyRetention(none, today),
      weeklyCohorts: cohort ? weeklyCohorts(cohort.raw, range, today) : [],
      retention: cohort ? { requested: filters, applied: cohort.filters, extended: cohort.extended } : null
    };
  } catch (error) {
    console.error('admin stats: insights failed', error);
    return null;
  }
}
