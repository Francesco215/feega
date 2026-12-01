import type { SupabaseClient } from '@supabase/supabase-js';
import { createServiceRoleDb } from '$lib/server/db/client';
import { SERVICE_ROLE_USES } from '$lib/server/db/service-role-uses';
import type { Bucket } from './previews';

const USE_PATH = 'src/lib/server/cloud-vm/preview-bucket.ts';
const BUCKET = 'cloud-previews';
const OCTET_STREAM = 'application/octet-stream';

function storage() {
  const use = SERVICE_ROLE_USES.find((candidate) => candidate.path.startsWith(USE_PATH));
  if (!use) {
    throw new Error('cloud previews service role use not declared');
  }

  return (createServiceRoleDb(use) as unknown as SupabaseClient).storage.from(BUCKET);
}

export function previewBucket(): Bucket {
  return {
    async put(path, bytes) {
      const { error } = await storage().upload(path, bytes, { contentType: OCTET_STREAM, upsert: true });
      if (error) {
        throw error;
      }
    },
    async get(path) {
      const { data } = await storage().download(path);
      return data ? new Uint8Array(await data.arrayBuffer()) : null;
    },
    async remove(paths) {
      await storage().remove(paths);
    },
    async uploadUrl(path) {
      const { data, error } = await storage().createSignedUploadUrl(path, { upsert: true });
      if (error || !data) {
        throw error ?? new Error(`no upload URL for ${path}`);
      }

      return data.signedUrl;
    },
    async sizeOf(path) {
      const { data } = await storage().info(path);
      return data?.size ?? null;
    }
  };
}
