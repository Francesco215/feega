import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';

const DEV_SECRET = 'feega-cloud-dev-only';

export type GitHubApp = { clientId: string; secret: string; slug: string };

export function cloudSecret(): string {
  const secret = env.FEEGA_CLOUD_SECRET || (dev ? DEV_SECRET : '');
  if (!secret) {
    throw new Error('FEEGA_CLOUD_SECRET not configured');
  }

  return secret;
}

export function githubApp(): GitHubApp | null {
  const { GITHUB_APP_CLIENT_ID: clientId, GITHUB_APP_CLIENT_SECRET: secret, GITHUB_APP_SLUG: slug } = env;

  return clientId && secret && slug ? { clientId, secret, slug } : null;
}

export const realtimeOf = () => ({ url: publicEnv.PUBLIC_SUPABASE_URL ?? '', key: publicEnv.PUBLIC_SUPABASE_ANON_KEY ?? '' });

export const roomJwtSecret = () => env.SUPABASE_JWT_SECRET || undefined;
