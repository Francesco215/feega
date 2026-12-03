import type { VisitorRole } from '../../../packages/share-protocol/src/frame';
import type { ShareVisibility } from '../host/share-port';

const MINUTE_MS = 60_000;
const MINUTES_PER_HOUR = 60;

export function expiryLabel(expiresAt: string | undefined, now: number = Date.now()): string {
  const end = expiresAt ? Date.parse(expiresAt) : NaN;
  if (Number.isNaN(end)) {
    return '';
  }
  const minutes = Math.round((end - now) / MINUTE_MS);
  if (minutes <= 0) {
    return 'now';
  }
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;
  if (hours === 0) {
    return `in ${rest} min`;
  }
  return rest === 0 ? `in ${hours} h` : `in ${hours} h ${rest} min`;
}

export const LIVE_LINK_NAME = 'Live link';

export const LIVE_LINK_EXPLAINER = 'Your app runs on your computer. Others see and edit it live while your editor is open. Works with every app Feega supports. A Cloud link runs the app in the browser instead, in beta, for some apps only.';

export const roleLabel = (role: string) => (role === 'editor' ? 'Editor' : 'Viewer');

export const copyLabel = (copied: boolean) => (copied ? 'Copied' : 'Copy');

export const otherRole = (role: VisitorRole): VisitorRole => (role === 'editor' ? 'viewer' : 'editor');

export const roleToggleLabel = (role: VisitorRole) => `Make ${otherRole(role)}`;

const VISIBILITY_LABEL: Record<ShareVisibility, string> = { link: 'Anyone with the link', org: 'Only collaborators' };

const OPENED_BY: Record<ShareVisibility, string> = {
  link: 'Anyone with the link can open it after signing in to Feega with a free account.',
  org: 'Only members of your team can open it, after signing in to Feega.'
};

export const visibilityLabel = (visibility: ShareVisibility) => VISIBILITY_LABEL[visibility];

export const openedBy = (visibility: ShareVisibility) => OPENED_BY[visibility];
