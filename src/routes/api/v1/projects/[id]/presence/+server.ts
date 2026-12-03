import type { RequestHandler } from './$types';
import { markPresence } from '$lib/server/projects/handlers';

export const POST: RequestHandler = ({ request, params }) => markPresence(request, params.id);
