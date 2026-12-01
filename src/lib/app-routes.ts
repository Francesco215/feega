import { CLOUD_PATH } from '$lib/cloud/access';
import { DEEP_LINK_PATH } from '$lib/cloud/client/deeplink';

export const DASHBOARD_PATH = '/app';

const REACHABLE_PATHS: readonly string[] = [DASHBOARD_PATH, '/app/settings/profile', '/app/settings/billing', '/app/admin/stats', CLOUD_PATH, DEEP_LINK_PATH];

export function isReachable(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return REACHABLE_PATHS.includes(path);
}
