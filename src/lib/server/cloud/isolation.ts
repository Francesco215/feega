import type { Handle } from '@sveltejs/kit';
import { CLOUD_PATH } from '$lib/cloud/access';

const ISOLATION_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp'
};

function isCloudPath(pathname: string): boolean {
  return pathname === CLOUD_PATH || pathname.startsWith(`${CLOUD_PATH}/`);
}

export const crossOriginIsolation: Handle = async ({ event, resolve }) => {
  const response = await resolve(event);
  if (!isCloudPath(event.url.pathname)) {
    return response;
  }

  for (const [name, value] of Object.entries(ISOLATION_HEADERS)) {
    response.headers.set(name, value);
  }
  return response;
};
