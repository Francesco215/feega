import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

export const SESSION = 'sid';
export const SIGNED_IN = 'signed in';
export const SIGNED_OUT = 'login form';

const page = (body: string) => `<html><head><title>app</title></head><body>${body}</body></html>`;

const signedIn = (req: IncomingMessage) => (req.headers.cookie ?? '').split('; ').includes(`${SESSION}=ok`);

const html = (res: ServerResponse, body: string, headers: Record<string, string | string[]> = {}) => res.writeHead(200, { 'content-type': 'text/html', ...headers }).end(page(body));

const redirect = (res: ServerResponse, location: string, headers: Record<string, string | string[]> = {}) => res.writeHead(302, { location, ...headers }).end();

export async function listen(server: Server, host = '127.0.0.1'): Promise<string> {
  await new Promise<void>((done) => server.listen(0, host, done));
  return `http://${host === '127.0.0.1' ? 'localhost' : host}:${(server.address() as { port: number }).port}`;
}

function home(req: IncomingMessage, res: ServerResponse) {
  if (!signedIn(req)) {
    redirect(res, `http://${req.headers.host}/login`);
    return;
  }
  html(res, `<p id="state">${SIGNED_IN}</p><form method="post" action="/logout"><button id="logout">log out</button></form><a id="other" href="/other">other</a>`);
}

export function cookieApp(): Server {
  return createServer((req, res) => {
    const sameOrigin = req.method !== 'POST' || req.headers.origin === `http://${req.headers.host}`;
    if (!sameOrigin) {
      res.writeHead(403).end('cross-site POST form submissions are forbidden');
      return;
    }
    if (req.url === '/login' && req.method === 'POST') {
      redirect(res, `http://${req.headers.host}/`, { 'set-cookie': `${SESSION}=ok; Domain=localhost; Path=/; HttpOnly; SameSite=Lax` });
      return;
    }
    if (req.url === '/login') {
      html(res, `<p id="state">${SIGNED_OUT}</p><form method="post" action="/login"><button id="login">log in</button></form>`);
      return;
    }
    if (req.url === '/logout') {
      redirect(res, '/login', { 'set-cookie': `${SESSION}=; Domain=localhost; Path=/; Max-Age=0; SameSite=Lax` });
      return;
    }
    home(req, res);
  });
}

export function provider(): Server {
  return createServer((req, res) => {
    const back = new URL(req.url ?? '/', 'http://provider').searchParams.get('redirect_uri') ?? '/';
    html(res, `<p id="state">provider</p><a id="allow" href="${back}?code=granted">allow</a>`);
  });
}

export function oauthApp(providerUrl: string): Server {
  return createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
    if (url.pathname === '/login') {
      html(res, `<p id="state">${SIGNED_OUT}</p><a id="login" href="/auth">log in with provider</a>`);
      return;
    }
    if (url.pathname === '/auth') {
      redirect(res, `${providerUrl}/authorize?redirect_uri=${encodeURIComponent(`http://${req.headers.host}/callback`)}`);
      return;
    }
    if (url.pathname === '/callback' && url.searchParams.get('code') === 'granted') {
      redirect(res, '/', { 'set-cookie': `${SESSION}=ok; Path=/; HttpOnly; SameSite=Lax` });
      return;
    }
    if (url.pathname === '/logout') {
      redirect(res, '/login', { 'set-cookie': `${SESSION}=; Path=/; Max-Age=0` });
      return;
    }
    home(req, res);
  });
}
