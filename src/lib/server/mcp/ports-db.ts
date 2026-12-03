import type { SupabaseClient } from '@supabase/supabase-js';
import { createServiceRoleDb } from '$lib/server/db/client';
import { SERVICE_ROLE_USES } from '$lib/server/db/service-role-uses';
import { projectsOf, type ProjectEntry } from '$lib/server/projects/list';
import { presenceOfEntry, projectInfoOf } from './entry-ports';
import { ToolRefusal, type LivePort, type Presence, type ProjectInfo, type ProjectsPort } from './ports';

const PORTS_USE = SERVICE_ROLE_USES.find((use) => use.path.startsWith('src/lib/server/mcp/ports-db.ts'));
const UNKNOWN_NAME = 'Someone';
const HOST_HIDES = 'The session is open, but its host does not share this with remote clients yet.';

type Rows = Record<string, any>[];
type Failure = { message: string } | null;
type Answer = PromiseLike<{ data: Rows | null; error: Failure }>;

type Query = {
  select: (columns: string) => Filter;
};

type Filter = Answer & {
  in: (column: string, values: string[]) => Filter;
  eq: (column: string, value: string) => Filter;
  gte: (column: string, value: string) => Filter;
  limit: (count: number) => Filter;
  order: (column: string, options: { ascending: boolean }) => Filter;
};

function serviceDb() {
  if (!PORTS_USE) {
    throw new Error('mcp ports service-role use not declared');
  }

  return createServiceRoleDb(PORTS_USE) as unknown as SupabaseClient;
}

function from(name: string): Query {
  if (!PORTS_USE) {
    throw new Error('mcp ports service-role use not declared');
  }

  return (createServiceRoleDb(PORTS_USE) as unknown as { from: (name: string) => Query }).from(name);
}

async function rowsOf(filter: Filter): Promise<Rows> {
  const { data, error } = await filter;
  if (error) {
    throw new Error(`mcp: ${error.message}`);
  }

  return data ?? [];
}

async function namesOf(userIds: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(userIds.filter(Boolean))];
  if (!unique.length) {
    return new Map();
  }

  const people = await rowsOf(from('profiles').select('id, name, email').in('id', unique));

  return new Map(people.map((p) => [p.id, p.name || p.email?.split('@')[0] || UNKNOWN_NAME]));
}

export async function dbOrgIds(userId: string): Promise<string[]> {
  const rows = await rowsOf(from('orgs_members').select('org_id').eq('user_id', userId));

  return rows.map((row) => row.org_id);
}

async function projectsOfOrgs(orgIds: string[]): Promise<{ orgId: string; entry: ProjectEntry }[]> {
  const db = serviceDb();
  const perOrg = await Promise.all(orgIds.map(async (orgId) => (await projectsOf(orgId, db)).map((entry) => ({ orgId, entry }))));

  return perOrg.flat();
}

const byRecentEdit = (a: ProjectInfo, b: ProjectInfo) => (b.lastEditedAt ?? '').localeCompare(a.lastEditedAt ?? '');

export const dbProjects: ProjectsPort = {
  list: async (orgIds) => (await projectsOfOrgs(orgIds)).map(({ orgId, entry }) => projectInfoOf(orgId, entry)).sort(byRecentEdit),

  find: async (orgIds, ref) => {
    const all = await projectsOfOrgs(orgIds);
    const found = all.find(({ entry }) => entry.id === ref) ?? all.find(({ entry }) => entry.name.toLowerCase() === ref.toLowerCase());

    return found ? projectInfoOf(found.orgId, found.entry) : null;
  },

  presence: async (project): Promise<Presence[]> => {
    const entries = await projectsOf(project.orgId, serviceDb());

    const entry = entries.find((candidate) => candidate.id === project.id);

    return entry ? presenceOfEntry(entry) : [];
  }
};

export const dbLive: LivePort = {
  sessionOf: async (project) => {
    const [session] = await rowsOf(
      from('share_sessions').select('id, host_user_id').eq('team_project_id', project.id).eq('status', 'live').gte('expires_at', new Date().toISOString()).order('started_at', { ascending: false }).limit(1)
    );
    if (!session) {
      return null;
    }

    return { id: session.id, hostName: (await namesOf([session.host_user_id])).get(session.host_user_id) ?? UNKNOWN_NAME };
  },

  selection: async () => {
    throw new ToolRefusal(HOST_HIDES);
  },

  changes: async () => {
    throw new ToolRefusal(HOST_HIDES);
  },

  screenshot: async () => {
    throw new ToolRefusal(HOST_HIDES);
  }
};
