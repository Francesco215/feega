import type { RequestHandler } from './$types';
import vivariWorker from '../../../../node_modules/@vivari/core/dist/assets/sw.js?raw';
import previewWrapper from '$lib/server/cloud-vm/preview-sw.js?raw';

const HEADERS = {
  'Content-Type': 'text/javascript',
  'Service-Worker-Allowed': '/',
  'Cache-Control': 'no-cache'
};

const WORKER = `${previewWrapper}\n${vivariWorker}`;

export const GET: RequestHandler = () => new Response(WORKER, { headers: HEADERS });
