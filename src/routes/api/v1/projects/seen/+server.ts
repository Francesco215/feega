import type { RequestHandler } from './$types';
import { markSeen } from '$lib/server/projects/handlers';

export const POST: RequestHandler = ({ request }) => markSeen(request);
