import { sitemapIndexXml } from '$lib/site/sitemap';

export const prerender = true;

export function GET(): Response {
  return new Response(sitemapIndexXml(), { headers: { 'content-type': 'application/xml' } });
}
