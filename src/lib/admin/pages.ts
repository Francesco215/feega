export enum AdminPage {
  Overview = 'overview',
  Growth = 'growth',
  Adoption = 'adoption',
  Geography = 'geography',
  Realtime = 'realtime',
  Retention = 'retention',
  Usage = 'usage',
  Projects = 'projects',
  Billing = 'billing',
  Traffic = 'traffic',
  Funnel = 'funnel',
  Errors = 'errors'
}

export enum AdminExtra {
  InsightsActive = 'insightsActive',
  InsightsCountries = 'insightsCountries',
  InsightsRetention = 'insightsRetention',
  Growth = 'growth',
  Adoption = 'adoption',
  Billing = 'billing',
  Projects = 'projects',
  Reach = 'reach',
  Traffic = 'traffic'
}

export type StatsKey =
  | 'weekly'
  | 'retention'
  | 'signups'
  | 'funnel'
  | 'active'
  | 'onboarding'
  | 'features'
  | 'agents'
  | 'errors'
  | 'frameworks'
  | 'surfaces'
  | 'bySurface'
  | 'diffs'
  | 'editDims'
  | 'engagement';

type AdminPageEntry = { id: AdminPage; href: string; label: string; stats: readonly StatsKey[]; extras: readonly AdminExtra[]; ranged: boolean };

export const ADMIN_HOME = '/app/admin/stats';

const RANGE_PARAMS = ['range', 'from', 'to'];
const TRAILING_SLASHES = /\/+$/;

export const ADMIN_PAGES: readonly AdminPageEntry[] = [
  { id: AdminPage.Overview, href: ADMIN_HOME, label: 'Overview', stats: ['active', 'signups', 'engagement'], extras: [AdminExtra.InsightsActive, AdminExtra.Reach], ranged: true },
  { id: AdminPage.Growth, href: `${ADMIN_HOME}/growth`, label: 'Growth', stats: ['signups'], extras: [AdminExtra.Growth], ranged: true },
  { id: AdminPage.Adoption, href: `${ADMIN_HOME}/adoption`, label: 'Adoption', stats: [], extras: [AdminExtra.Adoption], ranged: true },
  { id: AdminPage.Geography, href: `${ADMIN_HOME}/geography`, label: 'Geography', stats: [], extras: [AdminExtra.InsightsCountries], ranged: true },
  { id: AdminPage.Realtime, href: `${ADMIN_HOME}/realtime`, label: 'Realtime', stats: [], extras: [AdminExtra.InsightsActive], ranged: false },
  { id: AdminPage.Retention, href: `${ADMIN_HOME}/retention`, label: 'Retention', stats: ['retention', 'funnel'], extras: [AdminExtra.InsightsRetention], ranged: true },
  {
    id: AdminPage.Usage,
    href: `${ADMIN_HOME}/usage`,
    label: 'Usage',
    stats: ['bySurface', 'weekly', 'surfaces', 'onboarding', 'diffs', 'editDims', 'features', 'agents', 'errors', 'frameworks'],
    extras: [],
    ranged: false
  },
  { id: AdminPage.Projects, href: `${ADMIN_HOME}/projects`, label: 'Projects', stats: [], extras: [AdminExtra.Projects], ranged: false },
  { id: AdminPage.Billing, href: `${ADMIN_HOME}/billing`, label: 'Billing', stats: [], extras: [AdminExtra.Billing], ranged: true },
  { id: AdminPage.Traffic, href: `${ADMIN_HOME}/traffic`, label: 'Traffic', stats: [], extras: [AdminExtra.Traffic], ranged: true },
  { id: AdminPage.Funnel, href: `${ADMIN_HOME}/funnel`, label: 'Funnel', stats: [], extras: [], ranged: true },
  { id: AdminPage.Errors, href: `${ADMIN_HOME}/errors`, label: 'Errors', stats: [], extras: [], ranged: true }
];

const trimmed = (pathname: string) => (pathname.length > 1 ? pathname.replace(TRAILING_SLASHES, '') : pathname);

export const isAdminPath = (pathname: string) => trimmed(pathname).startsWith(ADMIN_HOME);

export const activeAdminPage = (pathname: string): AdminPage | null => ADMIN_PAGES.find((page) => page.href === trimmed(pathname))?.id ?? null;

export const pageEntry = (id: AdminPage) => ADMIN_PAGES.find((page) => page.id === id) as AdminPageEntry;

export function adminHref(href: string, search: string) {
  const params = new URLSearchParams(search);
  const kept = new URLSearchParams(RANGE_PARAMS.filter((name) => params.has(name)).map((name) => [name, params.get(name) as string]));
  const query = kept.toString();

  return query ? `${href}?${query}` : href;
}
