import type { SupabaseClient } from '@supabase/supabase-js';
import { createServiceRoleDb } from '$lib/server/db/client';
import { SERVICE_ROLE_USES } from '$lib/server/db/service-role-uses';
import { isSid } from './sid';
import { roleIn, sessionById, type SessionRow } from './sessions';

const VISITOR_PATH = 'src/lib/server/cloud/visitor-db.ts';

export function visitorDb(): SupabaseClient {
  const use = SERVICE_ROLE_USES.find((entry) => entry.path.startsWith(VISITOR_PATH));
  if (!use) {
    throw new Error(`service role use missing: ${VISITOR_PATH}`);
  }

  return createServiceRoleDb(use) as unknown as SupabaseClient;
}

export async function visitorSession(db: SupabaseClient, sid: string, userId: string): Promise<SessionRow | null> {
  const session = isSid(sid) ? await sessionById(db, sid) : null;
  if (!session || !(await roleIn(db, session, userId))) {
    return null;
  }

  return session;
}
