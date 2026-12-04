import { githubStatusOf, type GithubStatus } from '$lib/github-account/status';
import { githubApp } from '$lib/server/cloud-vm/config';
import type { Db } from '$lib/server/db/client';
import { connectionOf } from '$lib/server/repos/github-connections';

export async function githubStatusFor(db: Db, userId: string): Promise<GithubStatus> {
  return githubStatusOf(githubApp(), await connectionOf(db, userId));
}
