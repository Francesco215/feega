import type { Actions, PageServerLoad } from './$types';
import { loadTeamPage } from '$lib/server/team/page';
import { REQUESTS, runTeamAction, type TeamActionName } from '$lib/server/team/page-actions';

export const load: PageServerLoad = (event) => loadTeamPage(event);

export const actions: Actions = Object.fromEntries(
  (Object.keys(REQUESTS) as TeamActionName[]).map((name) => [name, runTeamAction(REQUESTS[name])])
);
