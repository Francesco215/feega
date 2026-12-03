import type { RequestHandler } from './$types';
import { openCors, openPreflight } from '$lib/server/mcp/cors';
import { handleMcp } from '$lib/server/mcp/http';
import { mcpDeps } from '$lib/server/mcp/wiring';

const serve: RequestHandler = async ({ request }) => openCors(await handleMcp(request, mcpDeps()));

export const GET = serve;
export const POST = serve;
export const DELETE = serve;
export const OPTIONS: RequestHandler = async () => openPreflight();
