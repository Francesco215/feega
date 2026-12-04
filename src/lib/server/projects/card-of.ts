import { PresenceKind, type Presence, type ProjectCard } from '$lib/projects/card';
import type { PresenceLine, ProjectEntry } from './list';
import { Surface } from './store';

const lineOf = (line: PresenceLine): Presence =>
  line.surface === Surface.Local ? { kind: PresenceKind.Local, who: line.name, avatar: line.avatar, device: line.device ?? '' } : { kind: PresenceKind.Cloud, who: line.name, avatar: line.avatar };

function presenceOf(entry: ProjectEntry): Presence[] {
  const active: Presence[] = entry.presence.map(lineOf);
  if (entry.links.live > 0) {
    active.push({ kind: PresenceKind.Live, viewers: entry.links.viewers });
  }
  if (active.length) {
    return active;
  }

  return [{ kind: PresenceKind.Idle, who: entry.lastEditedBy?.name ?? null, avatar: entry.lastEditedBy?.avatar ?? null, at: entry.lastEditedAt }];
}

export function cardOf(entry: ProjectEntry): ProjectCard {
  return {
    id: entry.id,
    name: entry.name,
    framework: entry.framework,
    repo: entry.repo,
    branch: entry.branch,
    presence: presenceOf(entry),
    liveLinkId: entry.liveLinkId,
    at: entry.lastEditedAt ?? entry.lastOpenedAt
  };
}
