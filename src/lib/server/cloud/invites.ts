import { env } from '$env/dynamic/private';
import { CloudAccess } from '$lib/cloud/access';
import { isListed } from '$lib/server/email-allowlist';

export function cloudAccessOf(email: string | null | undefined): CloudAccess {
  return isListed(email, env.CLOUD_INVITES) ? CloudAccess.Granted : CloudAccess.InviteOnly;
}
