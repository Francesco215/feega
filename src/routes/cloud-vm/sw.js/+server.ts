import type { RequestHandler } from './$types';
import worker from '../../../../node_modules/@vivari/core/dist/assets/sw.js?raw';

const HEADERS = {
  'Content-Type': 'text/javascript',
  'Service-Worker-Allowed': '/',
  'Cache-Control': 'no-cache'
};

export const GET: RequestHandler = () => new Response(worker, { headers: HEADERS });
