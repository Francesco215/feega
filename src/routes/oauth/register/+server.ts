import type { RequestHandler } from './$types';
import { openCors, openPreflight } from '$lib/server/mcp/cors';
import { handleRegister } from '$lib/server/mcp/http';
import { mcpDeps } from '$lib/server/mcp/wiring';

export const POST: RequestHandler = async ({ request }) => openCors(await handleRegister(request, mcpDeps()));
export const OPTIONS: RequestHandler = async () => openPreflight();
