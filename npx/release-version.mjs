const LATEST_URL = 'https://registry.npmjs.org/feega/latest';
const TIMEOUT_MS = 5000;

export async function releaseVersionOf({ fetch: get = fetch, fallback }) {
  try {
    const response = await get(LATEST_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const body = await response.json();

    return response.ok && typeof body.version === 'string' ? body.version : fallback;
  } catch {
    return fallback;
  }
}
