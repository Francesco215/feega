import type { ProjectEntry } from '$lib/server/projects/list';
import type { Presence, ProjectInfo } from './ports';

export const projectInfoOf = (orgId: string, entry: ProjectEntry): ProjectInfo => ({
  id: entry.id,
  orgId,
  name: entry.name,
  repo: entry.repo,
  branch: entry.branch,
  lastEditedAt: entry.lastEditedAt,
  lastEditedBy: entry.lastEditedBy?.name ?? null
});

export const presenceOfEntry = (entry: ProjectEntry): Presence[] => entry.presence.map((line) => ({ name: line.name, surface: line.surface, device: line.device, since: line.since }));
