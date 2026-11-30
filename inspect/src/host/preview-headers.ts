import type { IncomingHttpHeaders, OutgoingHttpHeaders } from 'node:http';

export type Origins = { app: URL; preview: string };

type Rewrite = (value: string, origins: Origins) => string;

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
const CROSS_SITE_ATTRIBUTES = ['SameSite=None', 'Secure'];
const DROPPED_COOKIE_ATTRIBUTES = /^(domain|samesite|secure)(=|$)/i;

const isApp = (url: URL, { app, preview }: Origins) => url.origin !== preview && url.protocol === app.protocol && url.port === app.port && LOOPBACK.has(url.hostname) && LOOPBACK.has(app.hostname);

function rebased(value: string, from: (url: URL) => boolean, to: string): string | null {
  const url = URL.canParse(value) ? new URL(value) : null;
  if (!url || !from(url)) {
    return null;
  }
  return `${to}${url.pathname}${url.search}${url.hash}`;
}

export const inPreview = (value: string, origins: Origins) => rebased(value, (url) => isApp(url, origins), origins.preview);

const toPreview: Rewrite = (value, origins) => inPreview(value, origins) ?? value;

const toApp: Rewrite = (value, origins) => rebased(value, (url) => url.origin === origins.preview, origins.app.origin) ?? value;

const toAppOrigin: Rewrite = (value, origins) => (value === origins.preview ? origins.app.origin : value);

const previewCookie: Rewrite = (value) => {
  const kept = value.split(';').map((part) => part.trim()).filter((part, i) => i === 0 || !DROPPED_COOKIE_ATTRIBUTES.test(part));
  return [...kept, ...CROSS_SITE_ATTRIBUTES].join('; ');
};

const REQUEST_RULES: Record<string, Rewrite> = { origin: toAppOrigin, referer: toApp };

const RESPONSE_RULES: Record<string, Rewrite> = { location: toPreview, 'content-location': toPreview, 'set-cookie': previewCookie };

function rewritten<T extends IncomingHttpHeaders | OutgoingHttpHeaders>(headers: T, rules: Record<string, Rewrite>, origins: Origins): T {
  const entries = Object.entries(headers).map(([name, value]) => {
    const rule = rules[name];
    if (!rule || value === undefined) {
      return [name, value];
    }
    return [name, Array.isArray(value) ? value.map((v) => rule(String(v), origins)) : rule(String(value), origins)];
  });
  return Object.fromEntries(entries) as T;
}

export const requestHeaders = (headers: IncomingHttpHeaders, origins: Origins) => rewritten(headers, REQUEST_RULES, origins);

export const responseHeaders = (headers: IncomingHttpHeaders, origins: Origins) => rewritten(headers, RESPONSE_RULES, origins);
