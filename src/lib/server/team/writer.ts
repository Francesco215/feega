import { createServiceRoleDb, type Db } from '$lib/server/db/client';
import { SERVICE_ROLE_USES } from '$lib/server/db/service-role-uses';

const TEAM_WRITES = SERVICE_ROLE_USES.find((u) => u.path.startsWith('src/lib/server/team/writer.ts'))!;

export const teamWriter = (): Db => createServiceRoleDb(TEAM_WRITES);
