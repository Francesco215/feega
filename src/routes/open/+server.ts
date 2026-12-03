import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { projectLocationOf } from '$lib/projects/paths';

const TEMPORARY_REDIRECT = 307;

export const GET: RequestHandler = ({ url }) => redirect(TEMPORARY_REDIRECT, projectLocationOf(url.searchParams));
