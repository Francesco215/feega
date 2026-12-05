export type Grade = 'below' | 'good' | 'great';
export type Shape = 'flattening' | 'still falling';

type Cohort = { week: string; installs: number; cells: { week: number; rate: number | null }[] };
type DailyPoint = { day: number; eligible: number; retained: number; rate: number };
type Band = { good: [number, number]; great: number };
type Target = Band & { id: string; label: string; week: number };
type Tier = { name: string; value: string };
type DailyBenchmark = { label: string; day: number; source: string; tiers: Tier[] };

export type TargetRow = { id: string; label: string; ours: number | null; good: string; great: string; grade: Grade | null };
export type DailyRow = { label: string; source: string; ours: string; reference: string };

export const NO_HISTORY = 'Not enough history yet';
export const NO_FIT_BELOW = 12;
export const SHAPE_WEEKS = { from: 3, to: 4 };
export const SHAPE_MAX_DROP = 0.2;
export const MONTH_ONE_DAY = 30;
export const SHAPE_GRADE: Record<Shape, Grade> = { flattening: 'good', 'still falling': 'below' };
export const SHAPE_RULE = 'Week 4 loses under 20% of week 3';

export const TARGETS: Target[] = [
  { id: 'w1', label: 'Week 1', week: 1, good: [20, 30], great: 40 },
  { id: 'w4', label: 'Week 4', week: 4, good: [10, 15], great: 20 }
];

export const DAILY_BENCHMARKS: DailyBenchmark[] = [
  { label: 'D1', day: 1, source: 'Amplitude', tiers: [{ name: 'Median', value: '4%' }, { name: 'top 25%', value: '11%' }, { name: 'top 10%', value: '21%' }] },
  { label: 'D7', day: 7, source: 'Amplitude', tiers: [{ name: 'Median', value: '2%' }, { name: 'top 25%', value: '5.6%' }, { name: 'top 10%', value: '12%' }] },
  { label: 'Month 1', day: MONTH_ONE_DAY, source: 'Amplitude', tiers: [{ name: 'Median', value: '5.6%' }, { name: 'top 25%', value: '13%' }, { name: 'top 10%', value: '25%' }] },
  { label: 'Month 1', day: MONTH_ONE_DAY, source: 'Pendo B2B', tiers: [{ name: 'Average', value: '39%' }, { name: 'best', value: 'about 66%' }] },
  { label: 'D1', day: 1, source: 'SaaS composite', tiers: [{ name: 'Typical', value: '35-45%' }] },
  { label: 'D7', day: 7, source: 'SaaS composite', tiers: [{ name: 'Typical', value: '20-30%' }] },
  { label: 'D30', day: MONTH_ONE_DAY, source: 'SaaS composite', tiers: [{ name: 'Typical', value: '12-20%' }] }
];

export const SIX_MONTH_REFERENCES = [
  { label: 'Consumer SaaS', good: '40%', great: '70%' },
  { label: 'SMB SaaS, paying customers', good: '60%', great: '80%' }
];

export const SOURCES = [
  { label: 'Amplitude benchmarks', href: 'https://amplitude.com/benchmarks/product-performance' },
  { label: 'Pendo 2024 product benchmarks', href: 'https://www.pendo.io/product-benchmarks/' },
  { label: "Lenny's Newsletter, What is good retention", href: 'https://www.lennysnewsletter.com/p/what-is-good-retention-issue-29' }
];

export function gradeRate(value: number, band: Band): Grade {
  if (value > band.great) {
    return 'great';
  }

  return value >= band.good[0] ? 'good' : 'below';
}

export function cohortAverage(cohorts: Cohort[], week: number) {
  let installs = 0;
  let weighted = 0;

  for (const cohort of cohorts) {
    const rate = cohort.cells.find((cell) => cell.week === week)?.rate;

    if (rate === null || rate === undefined || cohort.installs <= 0) {
      continue;
    }

    installs += cohort.installs;
    weighted += cohort.installs * rate;
  }

  return installs ? Math.round((weighted / installs) * 10) / 10 : null;
}

export function curveShape(before: number | null, after: number | null): Shape | null {
  if (before === null || after === null || before <= 0) {
    return null;
  }

  return (before - after) / before < SHAPE_MAX_DROP ? 'flattening' : 'still falling';
}

export const shapeOf = (cohorts: Cohort[]) => curveShape(cohortAverage(cohorts, SHAPE_WEEKS.from), cohortAverage(cohorts, SHAPE_WEEKS.to));

export function targetRows(cohorts: Cohort[]): TargetRow[] {
  return TARGETS.map((target) => {
    const ours = cohortAverage(cohorts, target.week);

    return {
      id: target.id,
      label: target.label,
      ours,
      good: `${target.good[0]}-${target.good[1]}%`,
      great: `over ${target.great}%`,
      grade: ours === null ? null : gradeRate(ours, target)
    };
  });
}

export function dailyRows(daily: DailyPoint[]): DailyRow[] {
  return DAILY_BENCHMARKS.map((benchmark) => {
    const point = daily.find((entry) => entry.day === benchmark.day && entry.eligible > 0);

    return {
      label: benchmark.label,
      source: benchmark.source,
      ours: point ? `${point.rate}%` : NO_HISTORY,
      reference: benchmark.tiers.map((tier) => `${tier.name} ${tier.value}`).join(', ')
    };
  });
}

export const noFitYet = (day30: number | null, shape: Shape | null) => day30 !== null && day30 < NO_FIT_BELOW && shape === 'still falling';
