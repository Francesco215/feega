import type { ProjectCard } from '$lib/projects/card';
import type { Db } from '$lib/server/db/client';
import { cardOf } from '$lib/server/projects/card-of';
import { projectsOf } from '$lib/server/projects/list';
import { listMemberships } from '$lib/server/repos/orgs';
import { chooseOrg } from '$lib/server/tenancy/context';

export async function projectsHome(db: Db, userId: string, chosenOrgId: string | null): Promise<{ projects: ProjectCard[] }> {
  const membership = chooseOrg(await listMemberships(db, userId), chosenOrgId);
  if (!membership) {
    return { projects: [] };
  }

  return { projects: (await projectsOf(membership.org.id, db)).map(cardOf) };
}
