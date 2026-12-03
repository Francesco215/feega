import type { SupabaseClient } from '@supabase/supabase-js';
import { isFresh } from '$lib/cloud/links';
import type { Surface } from './store';

export type PresenceLine = { userId: string; name: string; surface: Surface; device: string | null; since: string };

export type ProjectEntry = {
  id: string;
  name: string;
  framework: string | null;
  repo: string | null;
  branch: string | null;
  lastOpenedAt: string;
  lastEditedAt: string | null;
  lastEditedBy: { id: string; name: string } | null;
  presence: PresenceLine[];
  links: { live: number; viewers: number };
  liveLinkId: string | null;
};

type ProjectRow = {
  id: string;
  name: string;
  framework: string | null;
  repo: string | null;
  branch: string | null;
  last_opened_at: string;
  last_edited_at: string | null;
  last_edited_by: string | null;
  last_edited_by_name: string | null;
};

type PresenceRow = { project_id: string; user_id: string; user_name: string; surface: Surface; device: string | null; since: string; last_seen_at: string };

type SessionRow = { id: string; team_project_id: string };

type MemberRow = { session_id: string };

const LIVE = 'live';

function failure(error: { message: string }): Error {
  return new Error(`projects list: ${error.message}`);
}

function rowsOf<T>(result: { data: unknown; error: { message: string } | null }): T[] {
  if (result.error) {
    throw failure(result.error);
  }

  return (result.data ?? []) as T[];
}

function group<T>(rows: T[], keyOf: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    groups.set(keyOf(row), [...(groups.get(keyOf(row)) ?? []), row]);
  }

  return groups;
}

const lineOf = (row: PresenceRow): PresenceLine => ({ userId: row.user_id, name: row.user_name, surface: row.surface, device: row.device, since: row.since });

const activityOf = (entry: ProjectEntry): number => Math.max(new Date(entry.lastOpenedAt).getTime(), entry.lastEditedAt ? new Date(entry.lastEditedAt).getTime() : 0);

function orderOf(a: ProjectEntry, b: ProjectEntry): number {
  const busy = Number(b.presence.length > 0) - Number(a.presence.length > 0);

  return busy || activityOf(b) - activityOf(a);
}

export async function projectsOf(orgId: string, db: SupabaseClient, now: Date = new Date()): Promise<ProjectEntry[]> {
  const projects = rowsOf<ProjectRow>(await db.from('team_projects').select('*').eq('org_id', orgId));
  if (!projects.length) {
    return [];
  }

  const ids = projects.map((project) => project.id);
  const presence = rowsOf<PresenceRow>(await db.from('project_presence').select('*').eq('org_id', orgId).in('project_id', ids));
  const sessions = rowsOf<SessionRow>(await db.from('share_sessions').select('id, team_project_id').eq('org_id', orgId).eq('status', LIVE).gte('expires_at', now.toISOString()).in('team_project_id', ids));
  const members = sessions.length ? rowsOf<MemberRow>(await db.from('share_members').select('session_id').in('session_id', sessions.map((session) => session.id)).is('removed_at', null)) : [];

  const activeByProject = group(presence.filter((row) => isFresh(row.last_seen_at, now)), (row) => row.project_id);
  const sessionsByProject = group(sessions, (session) => session.team_project_id);
  const viewersBySession = group(members, (member) => member.session_id);

  const entries = projects.map((project): ProjectEntry => {
    const live = sessionsByProject.get(project.id) ?? [];

    return {
      id: project.id,
      name: project.name,
      framework: project.framework,
      repo: project.repo,
      branch: project.branch,
      lastOpenedAt: project.last_opened_at,
      lastEditedAt: project.last_edited_at,
      lastEditedBy: project.last_edited_by ? { id: project.last_edited_by, name: project.last_edited_by_name ?? '' } : null,
      presence: (activeByProject.get(project.id) ?? []).map(lineOf),
      liveLinkId: live[0]?.id ?? null,
      links: { live: live.length, viewers: live.reduce((total, session) => total + (viewersBySession.get(session.id)?.length ?? 0), 0) }
    };
  });

  return entries.sort(orderOf);
}
