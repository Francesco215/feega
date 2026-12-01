import type { SupabaseClient } from '@supabase/supabase-js';
import { createServiceRoleDb } from '$lib/server/db/client';
import { SERVICE_ROLE_USES } from '$lib/server/db/service-role-uses';
import type { RoomGate } from './api';

const USE_PATH = 'src/lib/server/cloud-vm/room-gate.ts';
const MEMBERS = 'cloud_room_members';

function client(): SupabaseClient {
  const use = SERVICE_ROLE_USES.find((candidate) => candidate.path.startsWith(USE_PATH));
  if (!use) {
    throw new Error('cloud room gate service role use not declared');
  }

  return createServiceRoleDb(use) as unknown as SupabaseClient;
}

export const roomGate: RoomGate = {
  async admit({ room, userId, until }) {
    const { error } = await client()
      .from(MEMBERS)
      .upsert({ room, user_id: userId, expires_at: new Date(until).toISOString() }, { onConflict: 'room,user_id' });
    if (error) {
      throw error;
    }
  }
};
