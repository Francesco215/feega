import type { RequestHandler } from './$types';
import { openCors, openPreflight } from '$lib/server/mcp/cors';
import { handleRevoke } from '$lib/server/mcp/http';
import { mcpDeps } from '$lib/server/mcp/wiring';

export const POST: RequestHandler = async ({ request }) => openCors(await handleRevoke(request, mcpDeps()));
export const OPTIONS: RequestHandler = async () => openPreflight();
