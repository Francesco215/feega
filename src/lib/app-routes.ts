import { CLOUD_PATH } from '$lib/cloud/access';

export const DASHBOARD_PATH = '/app';

const REACHABLE_PATHS: readonly string[] = [DASHBOARD_PATH, '/app/settings/profile', '/app/settings/billing', '/app/admin/stats', CLOUD_PATH];

export function isReachable(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return REACHABLE_PATHS.includes(path);
}
