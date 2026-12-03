export enum LinkRelation {
  Hosted = 'hosted',
  Opened = 'opened'
}

export enum LinkFilter {
  All = 'all',
  Hosted = 'hosted',
  Opened = 'opened'
}

export enum LinkStatus {
  Live = 'live',
  Ended = 'ended',
  Expired = 'expired'
}

export enum LinkAccess {
  Open = 'open',
  Unavailable = 'unavailable'
}

export type LinkVisibility = 'link' | 'org';

export type Link = {
  id: string;
  name: string;
  relation: LinkRelation;
  hostName: string | null;
  role: 'host' | 'viewer' | 'editor' | null;
  visibility: LinkVisibility;
  status: LinkStatus;
  access: LinkAccess;
  startedAt: string;
};

export const LINKS_LIMIT = 50;

export function statusOf(session: { status: 'live' | 'closed'; expires_at: string }, now: Date): LinkStatus {
  if (session.status === 'closed') {
    return LinkStatus.Ended;
  }

  return new Date(session.expires_at).getTime() <= now.getTime() ? LinkStatus.Expired : LinkStatus.Live;
}

export function isEnded(session: { status: 'live' | 'closed'; expires_at: string }, now: Date): boolean {
  return statusOf(session, now) !== LinkStatus.Live;
}

export function isOpenable(link: Pick<Link, 'status' | 'access'>): boolean {
  return link.status === LinkStatus.Live && link.access === LinkAccess.Open;
}

export function matches(link: Pick<Link, 'relation'>, filter: LinkFilter): boolean {
  return filter === LinkFilter.All || (link.relation as string) === (filter as string);
}

export function sharePathOf(id: string): string {
  return `/s/${id}`;
}
