import { ERROR_EVENTS } from '$lib/admin/errors';
import { PARAM_COLUMNS } from '$lib/admin/event-params';
import { USAGE_COLUMNS, type UsageRow } from '$lib/admin/usage-row';
import { createServiceRoleDb } from '$lib/server/db/client';
import { SERVICE_ROLE_USES } from '$lib/server/db/service-role-uses';
import type { Surrounding, UsageRowSource } from './usage-rows';

const USE = SERVICE_ROLE_USES.find((use) => use.path.startsWith('src/lib/server/admin/usage-rows-db.ts'));

const PAGE_SIZE = 1000;
const MAX_PAGES = 100;
const NEIGHBOURS = 10;
const SEMVER = '^\\d+\\.\\d+\\.\\d+';
const ERROR_FILTER = `error_class.not.is.null,event.in.(${ERROR_EVENTS.join(',')})`;

type Result<T> = PromiseLike<{ data: T | null; error: unknown }>;

type Query = {
  filter: (column: string, operator: string, value: string) => Query;
  gte: (column: string, value: string) => Query;
  lt: (column: string, value: string) => Query;
  eq: (column: string, value: string) => Query;
  or: (filters: string) => Query;
  order: (column: string, options?: { ascending: boolean }) => Query;
  limit: (count: number) => Result<UsageRow[]>;
  range: (from: number, to: number) => Result<UsageRow[]>;
};

type Db = {
  from: (table: 'usage_events') => { select: (columns: string) => Query };
  rpc: (name: 'admin_excluded_installs', args: { p_exclude: boolean }) => Result<{ install_id: string }[]>;
};

function db() {
  if (!USE) {
    throw new Error('admin usage rows service role use not declared');
  }

  return createServiceRoleDb(USE) as unknown as Db;
}

const DETAIL_COLUMNS = [...new Set([...USAGE_COLUMNS.split(', '), ...PARAM_COLUMNS])].join(', ');

const select = (columns = USAGE_COLUMNS) => db().from('usage_events').select(columns).filter('ext_version', 'match', SEMVER);

async function unwrap(result: Result<UsageRow[]>) {
  const { data, error } = await result;

  if (error || data === null) {
    throw error ?? new Error('usage_events returned nothing');
  }

  return data;
}

async function pages(build: () => Query): Promise<UsageRow[]> {
  const rows: UsageRow[] = [];

  for (let page = 0; page < MAX_PAGES; page++) {
    const data = await unwrap(build().order('created_at').order('id').range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1));

    rows.push(...data);

    if (data.length < PAGE_SIZE) {
      break;
    }
  }

  return rows;
}

async function excludedInstalls() {
  const { data, error } = await db().rpc('admin_excluded_installs', { p_exclude: true });

  if (error || data === null) {
    throw error ?? new Error('admin_excluded_installs returned nothing');
  }

  return data.map((entry) => entry.install_id);
}

async function around(eventId: string): Promise<Surrounding | null> {
  const [at] = await unwrap(select(DETAIL_COLUMNS).eq('id', eventId).limit(1));

  if (!at) {
    return null;
  }

  const [before, after] = await Promise.all([
    unwrap(select(DETAIL_COLUMNS).eq('install_id', at.install_id).lt('created_at', at.created_at).order('created_at', { ascending: false }).limit(NEIGHBOURS)),
    unwrap(select(DETAIL_COLUMNS).eq('install_id', at.install_id).gte('created_at', at.created_at).order('created_at').limit(NEIGHBOURS + 1))
  ]);

  return { before, at, after: after.filter((row) => row.id !== at.id) };
}

export const usageRowsDb: UsageRowSource = {
  since: (from) => pages(() => select().gte('created_at', from)),
  errorsSince: (from) => pages(() => select().gte('created_at', from).or(ERROR_FILTER)),
  excludedInstalls,
  around
};
