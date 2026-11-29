import { createServiceRoleDb } from '$lib/server/db/client';
import { SERVICE_ROLE_USES } from '$lib/server/db/service-role-uses';

const SUBSCRIBERS_USE = SERVICE_ROLE_USES.find((use) => use.path.startsWith('src/lib/server/updates/subscribers-db.ts'));

type Upsert = (row: { email: string }, options: { onConflict: string; ignoreDuplicates: boolean }) => PromiseLike<{ error: { message: string } | null }>;

export async function dbSubscribe(email: string) {
  if (!SUBSCRIBERS_USE) {
    throw new Error('update_subscribers service-role use not declared');
  }

  const db = createServiceRoleDb(SUBSCRIBERS_USE) as unknown as { from: (table: 'update_subscribers') => { upsert: Upsert } };
  const { error } = await db.from('update_subscribers').upsert({ email }, { onConflict: 'email', ignoreDuplicates: true });
  if (error) {
    throw new Error(error.message);
  }
}
