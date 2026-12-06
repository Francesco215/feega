import type { SupabaseClient } from '@supabase/supabase-js';
import { json } from '@sveltejs/kit';
import { can, OrgAction, type OrgRole } from '$lib/org-roles';
import { authenticate, openOrg, type OrgCall } from '$lib/server/cli-auth';
import { CloudAction, planOf, refusalFor, type Plan, type PlanRefusal } from './plan';
import { isSid } from './sid';
import { roleIn, sessionById, sessionFor, type SessionRole, type SessionRow } from './sessions';
import { relaySecret } from './relay-key';
import { TokenCheck, verifyToken } from './token';
import { visitorDb } from './visitor-db';

const BEARER_PREFIX = 'Bearer ';

export enum Http {
  Ok = 200,
  Created = 201,
  BadRequest = 400,
  Unauthorized = 401,
  PaymentRequired = 402,
  Forbidden = 403,
  NotFound = 404,
  Conflict = 409,
  ServerError = 500,
  Unavailable = 503
}

export function reject(error: string, status: Http): Response {
  return json({ error }, { status });
}

export async function orgRoleOf(db: SupabaseClient, orgId: string, userId: string): Promise<OrgRole | null> {
  const { data } = await db.from('orgs_members').select('role').eq('org_id', orgId).eq('user_id', userId).maybeSingle();

  return (data as { role: OrgRole } | null)?.role ?? null;
}

export function refusePlan(refusal: PlanRefusal, plan: Plan): Response {
  return json({ error: refusal, editors: plan.editors, seats: plan.seats }, { status: Http.PaymentRequired });
}

export async function bodyOf(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null);

  return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
}

export type SessionCall = { call: OrgCall; session: SessionRow; role: SessionRole };

export async function openSessionCall(request: Request, id: string): Promise<SessionCall | Response> {
  const opened = await openOrg(request);
  if (opened.error) {
    return opened.error;
  }

  const { call } = opened;
  const session = isSid(id) ? await sessionFor(call.supabase, id, call.orgId) : null;
  if (!session) {
    return reject('session_not_found', Http.NotFound);
  }

  const role = await roleIn(call.supabase, session, call.user.id);
  if (!role) {
    return reject('removed_from_session', Http.Forbidden);
  }

  return { call, session, role };
}

export type MemberCall = { db: SupabaseClient; user: { id: string }; session: SessionRow; role: SessionRole };

async function sandboxHostOf(request: Request, sid: string): Promise<{ id: string } | null> {
  const header = request.headers.get('authorization');
  const secret = relaySecret();
  if (!header?.startsWith(BEARER_PREFIX) || !secret) {
    return null;
  }

  const verdict = await verifyToken(header.slice(BEARER_PREFIX.length), secret);

  return verdict.check === TokenCheck.Valid && verdict.claims.role === 'host' && verdict.claims.sid === sid ? { id: verdict.claims.sub } : null;
}

export async function openMemberCall(request: Request, id: string): Promise<MemberCall | Response> {
  const sandboxHost = await sandboxHostOf(request, id);
  const { user, error } = sandboxHost ? { user: sandboxHost, error: undefined } : await authenticate(request);
  if (error) {
    return error;
  }

  const db = visitorDb();
  const session = isSid(id) ? await sessionById(db, id) : null;
  if (!session) {
    return reject('session_not_found', Http.NotFound);
  }

  const role = await roleIn(db, session, user.id);
  if (!role) {
    return reject('removed_from_session', Http.Forbidden);
  }

  return { db, user, session, role };
}

export async function openCloudSessionCall(request: Request, id: string): Promise<SessionCall | Response> {
  const opened = await openSessionCall(request, id);
  if (opened instanceof Response) {
    return opened;
  }

  const { supabase, orgId, user } = opened.call;
  const role = await orgRoleOf(supabase, orgId, user.id);
  if (!role || !can(role, OrgAction.Edit)) {
    return opened;
  }

  const plan = await planOf(supabase, orgId);
  const refusal = refusalFor(plan, CloudAction.UseCloud, role);

  return refusal ? refusePlan(refusal, plan) : opened;
}
