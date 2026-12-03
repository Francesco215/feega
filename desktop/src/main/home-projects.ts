export type Presence = { user: string; surface: 'local' | 'cloud'; device: string; since: number };

export type AccountProject = { id: string; name: string; framework: string; repo: string | null; branch: string; presence: Presence[]; liveLinks: number; lastEditedBy: string | null; lastEditedAt: number | null };

export type LocalRecent = { dir: string; name: string; framework: string; at: number; repo: string | null };

export enum HomeAction {
  OpenLocal = 'open-local',
  OpenInBrowser = 'open-in-browser',
  PushToGitHub = 'push-to-github'
}

export type HomeRow = { name: string; framework: string; dir: string | null; at: number; projectId: string | null; action: HomeAction; browserUrl: string | null; cloneUrl: string | null; lines: string[]; active: boolean };

type HomeAsk = { recents: LocalRecent[]; projects: AccountProject[] | null; now: number };

const BROWSER_BASE = 'https://oh.feega.app/app/p/';
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const REMOTE = /github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i;

export function repoOfRemote(remote: string): string | null {
  const match = REMOTE.exec(remote.trim());

  return match ? `${match[1]}/${match[2]}`.toLowerCase() : null;
}

const since = (at: number, now: number) => {
  const age = now - at;
  if (age < MINUTE_MS) {
    return 'just now';
  }
  if (age < HOUR_MS) {
    return `${Math.floor(age / MINUTE_MS)}m ago`;
  }
  if (age < DAY_MS) {
    return `${Math.floor(age / HOUR_MS)}h ago`;
  }
  return `${Math.floor(age / DAY_MS)}d ago`;
};

const presenceLine = (who: Presence) => (who.surface === 'local' ? `${who.user} · running on ${who.device}` : `${who.user} · editing in Cloud`);

export function presenceLines(project: AccountProject, now: number): string[] {
  const lines = project.presence.map(presenceLine);
  if (project.liveLinks > 0) {
    lines.push(`Live link · ${project.liveLinks} viewing`);
  }
  if (lines.length === 0 && project.lastEditedAt !== null && project.lastEditedBy) {
    lines.push(`Last edited ${since(project.lastEditedAt, now)} by ${project.lastEditedBy}`);
  }
  return lines;
}

const isActive = (project: AccountProject) => project.presence.length > 0 || project.liveLinks > 0;

const localRow = (recent: LocalRecent, match: AccountProject | undefined, now: number): HomeRow => ({
  name: recent.name,
  framework: recent.framework,
  dir: recent.dir,
  at: recent.at,
  projectId: match?.id ?? null,
  action: HomeAction.OpenLocal,
  browserUrl: null,
  cloneUrl: null,
  lines: match ? presenceLines(match, now) : [],
  active: match ? isActive(match) : false
});

const accountRow = (project: AccountProject, now: number): HomeRow => ({
  name: project.name,
  framework: project.framework,
  dir: null,
  at: project.lastEditedAt ?? 0,
  projectId: project.id,
  action: project.repo ? HomeAction.OpenInBrowser : HomeAction.PushToGitHub,
  browserUrl: project.repo ? `${BROWSER_BASE}${project.id}` : null,
  cloneUrl: project.repo ? `https://github.com/${project.repo}.git` : null,
  lines: presenceLines(project, now),
  active: isActive(project)
});

const byActivity = (a: HomeRow, b: HomeRow) => Number(b.active) - Number(a.active) || b.at - a.at;

export function homeRows({ recents, projects, now }: HomeAsk): HomeRow[] {
  const known = projects ?? [];
  const byRepo = new Map(known.filter((project) => project.repo).map((project) => [project.repo!.toLowerCase(), project]));
  const local = recents.map((recent) => localRow(recent, recent.repo ? byRepo.get(recent.repo) : undefined, now));
  const here = new Set(local.map((row) => row.projectId));
  const away = known.filter((project) => !here.has(project.id)).map((project) => accountRow(project, now));

  return [...local, ...away.sort(byActivity)];
}
