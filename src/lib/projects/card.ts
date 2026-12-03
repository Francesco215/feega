export enum PresenceKind {
  Local = 'local',
  Cloud = 'cloud',
  Live = 'live',
  Idle = 'idle'
}

export type Presence =
  | { kind: PresenceKind.Local; who: string; device: string }
  | { kind: PresenceKind.Cloud; who: string }
  | { kind: PresenceKind.Live; viewers: number }
  | { kind: PresenceKind.Idle; who: string | null; at: string | null };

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
