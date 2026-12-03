import { TEAM_PATH } from '$lib/settings/paths';

export const JOINED_PARAM = 'joined';

export enum Joined {
  New = 'new',
  Already = 'already'
}

export const joinedPath = (joined: Joined): string => `${TEAM_PATH}?${JOINED_PARAM}=${joined}`;

export function joinedIn(params: URLSearchParams): Joined | null {
  const value = params.get(JOINED_PARAM);
  return Object.values(Joined).find((known) => known === value) ?? null;
}
