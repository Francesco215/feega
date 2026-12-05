import type { Answered, AskKind } from '../../../../packages/share-protocol/src/ask';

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

export enum Surface {
  Relay = 'relay',
  Cloud = 'cloud'
}

export type Place = { surface: Surface; seenAt: string; session: string | null };

export type Question = { project: ProjectInfo; caller: Caller; kind: AskKind; place: Place };

export type Asker = (question: Question) => Promise<Answered>;

export type LivePort = {
  ask: (project: ProjectInfo, caller: Caller, kind: AskKind) => Promise<Answered | null>;
};

export type McpPorts = { projects: ProjectsPort; repo: RepoPort; live: LivePort };

export type Caller = { userId: string; orgIds: string[]; editOrgIds: string[] };

export class ToolRefusal extends Error {}
