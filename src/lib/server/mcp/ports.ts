export type ProjectInfo = {
  id: string;
  orgId: string;
  name: string;
  repo: string | null;
  branch: string | null;
  lastEditedAt: string | null;
  lastEditedBy: string | null;
};

export type Presence = { name: string; surface: 'local' | 'cloud'; device: string | null; since: string };

export type ProjectsPort = {
  list: (orgIds: string[]) => Promise<ProjectInfo[]>;
  find: (orgIds: string[], ref: string) => Promise<ProjectInfo | null>;
  presence: (project: ProjectInfo) => Promise<Presence[]>;
};

export type RepoTarget = { repo: string; branch: string; userId: string };

export type FileEdit = { path: string; content: string; message: string };

export type RepoPort = {
  read: (target: RepoTarget, path: string) => Promise<string>;
  edit: (target: RepoTarget, edit: FileEdit) => Promise<{ commitUrl: string }>;
};

export type LiveSession = { id: string; hostName: string };

export type Shot = { mimeType: string; data: string };

export type LivePort = {
  sessionOf: (project: ProjectInfo) => Promise<LiveSession | null>;
  selection: (session: LiveSession) => Promise<string | null>;
  changes: (session: LiveSession) => Promise<string[] | null>;
  screenshot: (session: LiveSession) => Promise<Shot | null>;
};

export type McpPorts = { projects: ProjectsPort; repo: RepoPort; live: LivePort };

export type Caller = { userId: string; orgIds: string[] };

export class ToolRefusal extends Error {}
