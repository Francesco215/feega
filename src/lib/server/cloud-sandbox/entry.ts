import type { SupabaseClient } from '@supabase/supabase-js';
import { Runtime, runtimeOf } from '$lib/cloud/client/runtime';
import { Availability, availabilityOf, type Env } from './config';
import { sharesDb } from './shares-db';

export const SANDBOX_PAGE = '/app/sandbox';

type Input = { db: SupabaseClient; orgId: string; repo: string; phone: boolean; forced: boolean; env: Env; nowMs: number };

export async function sandboxEntryPath({ db, orgId, repo, phone, forced, env, nowMs }: Input): Promise<string | null> {
  if (availabilityOf(orgId, env) !== Availability.Open) {
    return null;
  }

  const { data } = await db.from('team_projects').select('id').eq('org_id', orgId).eq('repo', repo).maybeSingle();
  const projectId = (data as { id: string } | null)?.id;
  if (!projectId) {
    return null;
  }

  const existingSid = await sharesDb(db, '').fresh(projectId, nowMs);
  const chosen = runtimeOf({ existingSid, sandboxAllowed: true, phone, forced });
  if (chosen.runtime === Runtime.Join) {
    return `/s/${chosen.sid}`;
  }

  return chosen.runtime === Runtime.Sandbox ? `${SANDBOX_PAGE}/${projectId}` : null;
}
