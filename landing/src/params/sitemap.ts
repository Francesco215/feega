import type { ParamMatcher } from '@sveltejs/kit';
import { SITEMAPS } from '$lib/site/sitemap';

export const match: ParamMatcher = (param) => SITEMAPS.some((s) => s.name === param);
