import { isProjectPath, LINKS_PATH } from '$lib/projects/paths';
import { TEAM_PATH } from '$lib/settings/paths';

export const DASHBOARD_PATH = '/app';

const REACHABLE_PATHS: readonly string[] = [DASHBOARD_PATH, LINKS_PATH, '/app/settings/profile', '/app/settings/billing', TEAM_PATH, '/app/admin/stats'];

export function isReachable(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return REACHABLE_PATHS.includes(path) || isProjectPath(path);
}
