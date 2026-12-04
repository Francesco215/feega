import type { VisitorInfo } from '../../../../packages/share-protocol/src/frame';
import { isGuest } from '../../../../packages/share-protocol/src/visitor';
import { AccountState, ToView, VisitorKind } from '../../messages';

type View = { kind?: string; [key: string]: unknown };

export type Filtered = { text: string | null; appUrl?: string };

const toVisitorApp = (message: View, origin: string, _visitor?: VisitorInfo): Filtered => ({ text: JSON.stringify({ ...message, url: `${origin}/` }), appUrl: String(message.url) });

const toVisitorServer = (message: View, origin: string, _visitor?: VisitorInfo): Filtered => {
  const info = message.info as Record<string, unknown> | undefined;
  const bare = info && { ...info, url: `${origin}/`, command: '', pid: null, port: 0, lastError: '' };
  return { text: JSON.stringify({ ...message, info: bare }) };
};

const WAITING_FOR_HOST = 'Waiting for the host to approve this change';

const toAuthor = (message: View, _origin: string, visitor: VisitorInfo): Filtered => {
  const by = message.by as { userId?: string } | undefined;
  return { text: by?.userId === visitor.userId ? JSON.stringify({ kind: ToView.Status, text: WAITING_FOR_HOST }) : null };
};

const toOthers = (message: View, _origin: string, visitor: VisitorInfo): Filtered => {
  const peers = (message.peers as { userId: string }[]).filter((peer) => peer.userId !== visitor.userId);
  return { text: JSON.stringify({ ...message, peers }) };
};

const PROFILE_PATH = '/app/settings/profile';

const sidOf = (origin: string) => new URL(origin).hostname.split('.')[0];

const MEMBER = (visitor: VisitorInfo, webUrl: string, host?: string) => ({ state: AccountState.SignedIn, email: visitor.name, visitor: { role: visitor.role, kind: VisitorKind.Member, url: `${webUrl}${PROFILE_PATH}`, host } });

const GUEST = (visitor: VisitorInfo, webUrl: string, origin: string, host?: string) => ({ state: AccountState.SignedOut, email: visitor.name, visitor: { role: visitor.role, kind: VisitorKind.Guest, url: `${webUrl}/s/${sidOf(origin)}`, host } });

const toSelf = (_message: View, origin: string, visitor: VisitorInfo, webUrl: string, host?: string): Filtered => ({
  text: JSON.stringify({ kind: ToView.Account, ...(isGuest(visitor.userId) ? GUEST(visitor, webUrl, origin, host) : MEMBER(visitor, webUrl, host)) })
});

const hidden = (): Filtered => ({ text: null });

const FILTERS: Partial<Record<string, (message: View, origin: string, visitor: VisitorInfo, webUrl: string, host?: string) => Filtered>> = {
  [ToView.App]: toVisitorApp,
  [ToView.Account]: toSelf,
  [ToView.Teams]: hidden,
  [ToView.Github]: hidden,
  [ToView.CloudState]: hidden,
  [ToView.Share]: hidden,
  [ToView.Server]: toVisitorServer,
  [ToView.Preview]: toAuthor,
  [ToView.Peers]: toOthers
};

export function viewForVisitor(text: string, origin: string, visitor: VisitorInfo, webUrl: string, host?: string): Filtered {
  try {
    const message = JSON.parse(text) as View;
    const filter = message?.kind ? FILTERS[message.kind] : undefined;
    return filter ? filter(message, origin, visitor, webUrl, host) : { text };
  } catch {
    return { text };
  }
}
