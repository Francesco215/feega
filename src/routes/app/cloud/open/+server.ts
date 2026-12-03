import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { projectLocationOf } from '$lib/projects/paths';

const SEE_OTHER = 303;

export const GET: RequestHandler = ({ url }) => redirect(SEE_OTHER, projectLocationOf(url.searchParams));
