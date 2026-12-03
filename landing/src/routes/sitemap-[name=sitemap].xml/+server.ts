import { SITEMAPS, sitemapXml } from '$lib/site/sitemap';
import type { EntryGenerator, RequestHandler } from './$types';

export const prerender = true;

export const entries: EntryGenerator = () => SITEMAPS.map((s) => ({ name: s.name }));

export const GET: RequestHandler = ({ params }) => new Response(sitemapXml(params.name), { headers: { 'content-type': 'application/xml' } });
