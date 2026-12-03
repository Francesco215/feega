import type { SupabaseClient } from '@supabase/supabase-js';
import { namesOf } from '$lib/server/cloud/sessions';
import type { Who } from './store';

export async function whoIs(db: SupabaseClient, userId: string): Promise<Who> {
  const names = await namesOf(db, [userId]);

  return { id: userId, name: names.get(userId) as string };
}
