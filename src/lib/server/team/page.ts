import { redirect, type RequestEvent } from '@sveltejs/kit';
import type { User } from '@supabase/supabase-js';
import type { Db } from '$lib/server/db/client';
import { assignableRoles, can, EDITOR_ROLES, OrgAction, type OrgRole } from '$lib/org-roles';
import { FREE_EDITOR_SEATS } from '$lib/credit-ladder';
import { HOME_PATH } from '$lib/home-path';
import { listMemberships, type Membership } from '$lib/server/repos/orgs';
import { chooseOrg, ORG_COOKIE } from '$lib/server/tenancy/context';
import { TeamPlan, type PlanView } from '$lib/team/plan';
import { listTeam, type Team } from '$lib/server/team/team';
import type { SeatStatus } from '$lib/server/team/seat-billing';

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

export function planOf(seats: SeatStatus | null, editorsInList: number): PlanView {
  if (!seats) {
    return { plan: TeamPlan.Solo, editors: editorsInList, pastDue: false };
  }

  const pastDue = seats.pastDue || seats.unpaid;
  if (seats.paid) {
    return { plan: TeamPlan.Team, editors: seats.editors, pastDue };
  }

  const unpaidTeam = seats.editors > FREE_EDITOR_SEATS && !seats.grandfathered;
  return { plan: unpaidTeam ? TeamPlan.NeedsPayment : TeamPlan.Solo, editors: seats.editors, pastDue };
}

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

  const editorsInList = team.members.filter((m) => EDITOR_ROLES.includes(m.role)).length;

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
    plan: planOf(team.seats, editorsInList)
  };
}
