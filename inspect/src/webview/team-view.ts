import type { Team } from '../host/teams';

export type TeamMenu = { current: Team; switchable: boolean };

export function teamMenuOf(teams: Team[]): TeamMenu | null {
  const current = teams.find((team) => team.active) ?? teams[0];
  if (!current) {
    return null;
  }
  return { current, switchable: teams.length > 1 };
}
