import { createServiceRoleDb } from '$lib/server/db/client';
import { SERVICE_ROLE_USES } from '$lib/server/db/service-role-uses';
import { ToolRefusal, type LivePort, type Presence, type ProjectInfo, type ProjectsPort } from './ports';

const PORTS_USE = SERVICE_ROLE_USES.find((use) => use.path.startsWith('src/lib/server/mcp/ports-db.ts'));
const PRESENCE_WINDOW_MS = 3 * 60 * 1000;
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

const COLUMNS = 'id, org_id, name, repo, branch, last_edited_at, last_edited_by';

const projectOf = (row: Rows[number], names: Map<string, string>): ProjectInfo => ({
  id: row.id,
  orgId: row.org_id,
  name: row.name,
  repo: row.repo ?? null,
  branch: row.branch ?? null,
  lastEditedAt: row.last_edited_at ?? null,
  lastEditedBy: names.get(row.last_edited_by) ?? null
});

export async function dbOrgIds(userId: string): Promise<string[]> {
  const rows = await rowsOf(from('orgs_members').select('org_id').eq('user_id', userId));

  return rows.map((row) => row.org_id);
}

async function projectsIn(filter: Filter): Promise<ProjectInfo[]> {
  const rows = await rowsOf(filter);
  const names = await namesOf(rows.map((row) => row.last_edited_by));

  return rows.map((row) => projectOf(row, names));
}

export const dbProjects: ProjectsPort = {
  list: (orgIds) => projectsIn(from('projects').select(COLUMNS).in('org_id', orgIds).order('last_edited_at', { ascending: false })),

  find: async (orgIds, ref) => {
    const all = await projectsIn(from('projects').select(COLUMNS).in('org_id', orgIds));

    return all.find((project) => project.id === ref) ?? all.find((project) => project.name.toLowerCase() === ref.toLowerCase()) ?? null;
  },

  presence: async (project): Promise<Presence[]> => {
    const since = new Date(Date.now() - PRESENCE_WINDOW_MS).toISOString();
    const rows = await rowsOf(from('project_presence').select('user_id, surface, device, last_seen_at').eq('project_id', project.id).gte('last_seen_at', since));
    const names = await namesOf(rows.map((row) => row.user_id));

    return rows.map((row) => ({ name: names.get(row.user_id) ?? UNKNOWN_NAME, surface: row.surface, device: row.device ?? null, lastSeenAt: row.last_seen_at }));
  }
};

export const dbLive: LivePort = {
  sessionOf: async (project) => {
    const [cloud] = await rowsOf(from('cloud_projects').select('id').eq('org_id', project.orgId).eq('name', project.name).limit(1));
    if (!cloud) {
      return null;
    }

    const [session] = await rowsOf(
      from('share_sessions').select('id, host_user_id').eq('project_id', cloud.id).eq('status', 'live').gte('expires_at', new Date().toISOString()).order('started_at', { ascending: false }).limit(1)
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
