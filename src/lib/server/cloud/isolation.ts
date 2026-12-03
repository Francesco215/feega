import type { Handle } from '@sveltejs/kit';
import { CLOUD_PATH } from '$lib/cloud/access';
import { PROJECT_PATH } from '$lib/projects/paths';

const ISOLATION_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp'
};

const ISOLATED_ROOTS = [CLOUD_PATH, PROJECT_PATH];

function isCloudPath(pathname: string): boolean {
  return ISOLATED_ROOTS.some((root) => pathname === root || pathname.startsWith(`${root}/`));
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
