import type { Db } from '$lib/server/db/client';
import { createServiceRoleDb } from '$lib/server/db/client';
import { SERVICE_ROLE_USES } from '$lib/server/db/service-role-uses';

export type GithubConnection = { githubUserId: number; login: string; avatar: string; installationIds: number[] };

type Failure = { message: string } | null;
type Answer<T> = PromiseLike<{ data: T; error: Failure }>;
type Row = Record<string, any>;

type Filter<T> = Answer<T> & { eq: (column: string, value: string) => Filter<T>; select: (columns: string) => Filter<T>; maybeSingle: () => Answer<Row | null> };

type Table = {
  select: (columns: string) => Filter<Row[] | null>;
  upsert: (row: Row, options: { onConflict: string }) => Answer<null>;
  delete: () => Filter<null>;
  update: (row: Row) => Filter<null>;
};

type Client = { from: (name: string) => Table };

const TABLE = 'github_connections';
const VAULT_USE = SERVICE_ROLE_USES.find((use) => use.path.startsWith('src/lib/server/repos/github-connections.ts'));
const PUBLIC_COLUMNS = 'github_user_id, login, avatar_url, installation_ids';

function checked<T>(result: { data: T; error: Failure }): T {
  if (result.error) {
    throw new Error(`github connections: ${result.error.message}`);
  }

  return result.data;
}

const connectionFrom = (row: Row): GithubConnection => ({
  githubUserId: Number(row.github_user_id),
  login: row.login,
  avatar: row.avatar_url ?? '',
  installationIds: (row.installation_ids ?? []).map(Number)
});

export async function connectionOf(db: Db, userId: string): Promise<GithubConnection | null> {
  const table = (db as unknown as Client).from(TABLE);
  const row = checked(await table.select(PUBLIC_COLUMNS).eq('user_id', userId).maybeSingle());

  return row ? connectionFrom(row) : null;
}

function serviceClient(): Client {
  if (!VAULT_USE) {
    throw new Error('github connections service-role use not declared');
  }

  return createServiceRoleDb(VAULT_USE) as unknown as Client;
}

export function githubVault(client: () => Client = serviceClient) {
  const table = () => client().from(TABLE);

  async function sealedGrantOf(userId: string): Promise<string | null> {
    const row = checked(await table().select('sealed_grant').eq('user_id', userId).maybeSingle());

    return row?.sealed_grant ?? null;
  }

  async function installationIdsOf(userId: string): Promise<number[]> {
    const row = checked(await table().select('installation_ids').eq('user_id', userId).maybeSingle());

    return (row?.installation_ids ?? []).map(Number);
  }

  async function save(userId: string, connection: GithubConnection, sealedGrant: string): Promise<void> {
    const row = {
      user_id: userId,
      github_user_id: connection.githubUserId,
      login: connection.login,
      avatar_url: connection.avatar,
      installation_ids: connection.installationIds,
      sealed_grant: sealedGrant,
      updated_at: new Date().toISOString()
    };
    checked(await table().upsert(row, { onConflict: 'user_id' }));
  }

  async function renew(userId: string, sealedGrant: string): Promise<void> {
    checked(await table().update({ sealed_grant: sealedGrant, updated_at: new Date().toISOString() }).eq('user_id', userId));
  }

  async function remove(userId: string): Promise<void> {
    checked(await table().delete().eq('user_id', userId));
  }

  return { sealedGrantOf, installationIdsOf, save, renew, remove };
}

export type GithubVault = ReturnType<typeof githubVault>;
