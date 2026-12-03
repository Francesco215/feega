const NO_CONTENT = 204;
const PREFLIGHT_MAX_AGE_S = '600';

const OPEN_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, mcp-protocol-version, mcp-session-id, last-event-id',
  'access-control-expose-headers': 'www-authenticate, mcp-session-id'
};

export const openPreflight = () => new Response(null, { status: NO_CONTENT, headers: { ...OPEN_HEADERS, 'access-control-max-age': PREFLIGHT_MAX_AGE_S } });

export function openCors(response: Response): Response {
  const open = new Response(response.body, response);
  for (const [name, value] of Object.entries(OPEN_HEADERS)) {
    open.headers.set(name, value);
  }

  return open;
}
