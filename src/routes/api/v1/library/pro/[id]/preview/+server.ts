import { text } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { proPreviewDocument, proSubject, proPreviewParts } from '$lib/server/library/pro-preview';
import { storageStore } from '$lib/server/library/storage-store';

const NOT_FOUND = 404;

const CACHE = 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800';

export const GET: RequestHandler = async ({ params }) => {
  const subject = proSubject(params.id);
  if (!subject) {
    return text('Not a Pro library item', { status: NOT_FOUND });
  }

  const parts = await proPreviewParts(storageStore(), subject);
  if (!parts) {
    return text('Pro library item not uploaded', { status: NOT_FOUND });
  }

  return new Response(proPreviewDocument(subject, parts), {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': CACHE, 'x-robots-tag': 'noindex' }
  });
};
