import { redirect, type RequestEvent } from '@sveltejs/kit';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Db } from '$lib/server/db/client';
import { assignableRoles, can, OrgAction, type OrgRole } from '$lib/org-roles';
import { HOME_PATH } from '$lib/home-path';
import { listMemberships, type Membership } from '$lib/server/repos/orgs';
import { chooseOrg, ORG_COOKIE } from '$lib/server/tenancy/context';
import type { PlanView } from '$lib/team/plan';
import { planOf } from '$lib/server/cloud/plan';
import { planViewOf } from '$lib/server/team/plan-view';
import { listTeam, type Team } from '$lib/server/team/team';

const SEE_OTHER = 303;

export type TeamPageData = {
  org: { id: string; name: string };
  workspaces: { id: string; name: string }[];
  userId: string;
  role: OrgRole;
  members: Team['members'];
  invites: Team['invites'];
  linkActive: boolean;
  assignable: readonly OrgRole[];
  can: { invite: boolean; manageMembers: boolean; rename: boolean; transfer: boolean; leave: boolean; billing: boolean };
  plan: PlanView;
};

export type CurrentTeam = { membership: Membership; memberships: Membership[] };

export async function signedInUser(event: Pick<RequestEvent, 'locals'>): Promise<{ db: Db; user: User }> {
  const { session, user } = await event.locals.safeGetSession();
  const db = session && user ? await event.locals.db() : null;
  if (!user || !db) {
    throw redirect(SEE_OTHER, '/login');
  }
  return { db, user };
}

export async function currentTeam(db: Db, user: User, chosenOrgId: string | null): Promise<CurrentTeam> {
  const memberships = await listMemberships(db, user.id);
  const membership = chooseOrg(memberships, chosenOrgId);
  if (!membership) {
    throw redirect(SEE_OTHER, HOME_PATH);
  }
  return { membership, memberships };
}

export async function loadTeamPage(event: Pick<RequestEvent, 'locals' | 'cookies'>): Promise<TeamPageData> {
  const { db, user } = await signedInUser(event);
  const { membership, memberships } = await currentTeam(db, user, event.cookies.get(ORG_COOKIE) ?? null);
  const { org } = membership;

  const team = await listTeam({ db, userId: user.id, orgId: org.id });
  if (!team) {
    throw redirect(SEE_OTHER, HOME_PATH);
  }

  const plan = await planOf(db as unknown as SupabaseClient, org.id);

  return {
    org: { id: org.id, name: org.name },
    workspaces: memberships.map((m) => ({ id: m.org.id, name: m.org.name })),
    userId: user.id,
    role: team.role,
    members: team.members,
    invites: team.invites,
    linkActive: team.linkActive,
    assignable: assignableRoles(team.role),
    can: {
      invite: can(team.role, OrgAction.Invite),
      manageMembers: can(team.role, OrgAction.ManageMembers),
      rename: can(team.role, OrgAction.Rename),
      transfer: can(team.role, OrgAction.TransferOwnership),
      leave: can(team.role, OrgAction.Leave),
      billing: can(team.role, OrgAction.Billing)
    },
    plan: planViewOf(plan, Boolean(team.seats?.pastDue || team.seats?.unpaid))
  };
}
