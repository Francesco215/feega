import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { DEEP_LINK_PATH } from '$lib/cloud/client/deeplink';

const TEMPORARY_REDIRECT = 307;

export const GET: RequestHandler = ({ url }) => redirect(TEMPORARY_REDIRECT, `${DEEP_LINK_PATH}${url.search}`);
