import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { openCors, openPreflight } from '$lib/server/mcp/cors';
import { protectedResourceMetadata } from '$lib/server/mcp/http';

export const GET: RequestHandler = ({ url }) => openCors(json(protectedResourceMetadata(url.origin)));
export const OPTIONS: RequestHandler = async () => openPreflight();
