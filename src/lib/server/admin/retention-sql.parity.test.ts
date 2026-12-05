import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS, rpcArgs, type RetentionFilters } from '$lib/admin/retention-filters';
import { InsightPart, loadInsights, type ActivityRow, type CohortRaw, type InsightsSource } from './stats-insights';
import { pagedInsights } from './stats-insights-paged';
import { sqlInsights, type Rpc } from './stats-sql';

const URL = process.env.RETENTION_PG_URL;

type Db = { connect: () => Promise<void>; end: () => Promise<void>; query: (sql: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }> };
const { Client } = createRequire(import.meta.url)('pg') as { Client: new (config: { connectionString?: string }) => Db };
const NOW = new Date('2026-12-05T10:00:00Z');
const RANGE = { preset: '30d', from: '2026-11-06', to: '2026-12-05' } as const;
const TODAY = '2026-12-05';
const VERSION = '0.5.9';

const ids = { a: '00000000-0000-0000-0000-00000000000a', b: '00000000-0000-0000-0000-00000000000b', c: '00000000-0000-0000-0000-00000000000c', d: '00000000-0000-0000-0000-00000000000d' };

type Fixture = { install: string; day: string; event?: string; signed_in?: boolean | null; ci?: boolean | null; device_id?: string | null };

const FIXTURE: Fixture[] = [
  { install: ids.a, day: '2026-11-10', device_id: 'dev-a' },
  { install: ids.a, day: '2026-11-11', event: 'opened' },
  { install: ids.a, day: '2026-11-17', event: 'edit' },
  { install: ids.b, day: '2026-11-10' },
  { install: ids.c, day: '2026-11-12', signed_in: true, device_id: 'dev-c' },
  { install: ids.c, day: '2026-11-13', event: 'project_detected', signed_in: true },
  { install: ids.c, day: '2026-11-14', event: 'edit', signed_in: true },
  { install: ids.c, day: '2026-11-20', event: 'opened', signed_in: true }
];

const CI_RUN: Fixture[] = [
  { install: ids.d, day: '2026-11-10', ci: true },
  { install: ids.d, day: '2026-11-11', ci: true }
];

const activity = (): ActivityRow[] => FIXTURE.map((row) => ({ install_id: row.install, created_at: `${row.day}T12:00:00+00:00`, country: 'IT' }));

const run = describe.skipIf(!URL);

run('retention sql against a real postgres', () => {
  const db = new Client({ connectionString: URL });

  const rpc: Rpc = async <T>(fn: string, args: Record<string, unknown> = {}) => {
    const names = Object.keys(args);
    const sql = `select public.${fn}(${names.map((name, index) => `${name} => $${index + 1}`).join(', ')}) as out`;
    const { rows } = await db.query(sql, Object.values(args));

    return rows[0].out as T;
  };

  const cohorts = async (filters: RetentionFilters) => (await sqlInsights(rpc).cohorts(RANGE, TODAY, filters)).raw;

  const insert = async (rows: Fixture[]) => {
    for (const row of rows) {
      await db.query('insert into public.usage_events (created_at, install_id, device_id, event, ext_version, signed_in, ci) values ($1, $2, $3, $4, $5, $6, $7)', [
        `${row.day}T12:00:00Z`,
        row.install,
        row.device_id ?? null,
        row.event ?? 'session_start',
        VERSION,
        row.signed_in ?? null,
        row.ci ?? null
      ]);
    }
  };

  beforeAll(async () => {
    await db.connect();
    await db.query('truncate public.usage_events');
    await insert(FIXTURE);
  });

  afterAll(() => db.end());

  const insightsOf = (source: InsightsSource) => loadInsights(source, RANGE, NOW, [InsightPart.Retention]);
  const normal = (raw: CohortRaw) => JSON.stringify({ firsts: [...raw.firsts].sort((x, y) => x.day.localeCompare(y.day)), retained: [...raw.retained].sort((x, y) => x.offset - y.offset), weekActive: [...raw.weekActive].sort((x, y) => x.week.localeCompare(y.week) || x.offset - y.offset) });

  it('the default filters give exactly the numbers of the legacy function', async () => {
    const legacy = await rpc<CohortRaw>('admin_retention', { p_from: RANGE.from, p_to: RANGE.to, p_today: TODAY });

    expect(normal(await cohorts(DEFAULT_FILTERS))).toBe(normal(legacy));
  });

  it('the default filters give the numbers of the paged path', async () => {
    const paged = await insightsOf(pagedInsights(async () => activity()));
    const sql = await insightsOf(sqlInsights(rpc));

    expect(sql?.dailyRetention).toEqual(paged?.dailyRetention);
    expect(sql?.weeklyCohorts).toEqual(paged?.weeklyCohorts);
  });

  it('keeps CI installs out by default and counts them when asked', async () => {
    await insert(CI_RUN);
    const firstDay = async (filters: RetentionFilters) => (await cohorts(filters)).firsts.find((first) => first.day === '2026-11-10')?.installs;

    expect(await firstDay(DEFAULT_FILTERS)).toBe(2);
    expect(await firstDay({ ...DEFAULT_FILTERS, ci: 'include' })).toBe(3);

    await db.query('delete from public.usage_events where ci = true');
  });

  it('counts only signed in installs', async () => {
    const raw = await cohorts({ ...DEFAULT_FILTERS, population: 'signed_in' });

    expect(raw.firsts).toEqual([{ day: '2026-11-12', installs: 1 }]);
  });

  it('counts only anonymous installs', async () => {
    const raw = await cohorts({ ...DEFAULT_FILTERS, population: 'anonymous' });

    expect(raw.firsts).toEqual([{ day: '2026-11-10', installs: 2 }]);
  });

  it('starts the cohort on the first project detected', async () => {
    const raw = await cohorts({ ...DEFAULT_FILTERS, entry: 'project' });

    expect(raw.firsts).toEqual([{ day: '2026-11-13', installs: 1 }]);
    expect(raw.retained).toEqual([{ offset: 1, installs: 1 }, { offset: 7, installs: 1 }]);
  });

  it('starts the cohort on the first edit', async () => {
    const raw = await cohorts({ ...DEFAULT_FILTERS, entry: 'edit' });

    expect(raw.firsts).toEqual([{ day: '2026-11-14', installs: 1 }, { day: '2026-11-17', installs: 1 }]);
  });

  it('counts a return only when the editor was opened', async () => {
    const raw = await cohorts({ ...DEFAULT_FILTERS, return: 'opened' });

    expect(raw.retained).toEqual([{ offset: 1, installs: 1 }, { offset: 8, installs: 1 }]);
  });

  it('counts a return only when an edit was made', async () => {
    const raw = await cohorts({ ...DEFAULT_FILTERS, return: 'edit' });

    expect(raw.retained).toEqual([{ offset: 2, installs: 1 }, { offset: 7, installs: 1 }]);
  });

  it('counts devices, leaving out events without one', async () => {
    const raw = await cohorts({ ...DEFAULT_FILTERS, unit: 'devices' });

    expect(raw.firsts).toEqual([{ day: '2026-11-10', installs: 1 }, { day: '2026-11-12', installs: 1 }]);
  });

  it('answers empty for a value outside the whitelist', async () => {
    const raw = await rpc<CohortRaw>('admin_retention_v2', { p_from: RANGE.from, p_to: RANGE.to, p_today: TODAY, ...rpcArgs(DEFAULT_FILTERS), p_unit: 'users' });

    expect(raw).toEqual({ firsts: [], retained: [], weekActive: [] });
  });

  it('refuses the public roles', async () => {
    const { rows } = await db.query("select has_function_privilege('anon', 'public.admin_retention_v2(date,date,date,text,text,text,text,boolean)', 'execute') as anon, has_function_privilege('service_role', 'public.admin_retention_v2(date,date,date,text,text,text,text,boolean)', 'execute') as service");

    expect(rows[0]).toEqual({ anon: false, service: true });
  });
});
