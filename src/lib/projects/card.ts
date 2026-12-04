export enum PresenceKind {
  Local = 'local',
  Cloud = 'cloud',
  Live = 'live',
  Idle = 'idle'
}

export type Presence =
  | { kind: PresenceKind.Local; who: string; avatar: string | null; device: string }
  | { kind: PresenceKind.Cloud; who: string; avatar: string | null }
  | { kind: PresenceKind.Live; viewers: number }
  | { kind: PresenceKind.Idle; who: string | null; avatar: string | null; at: string | null };

export type ProjectCard = {
  id: string;
  name: string;
  framework: string | null;
  repo: string | null;
  branch: string | null;
  presence: Presence[];
  liveLinkId: string | null;
  at: string;
};
