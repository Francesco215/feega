import { FEEGA_BUNDLE } from './api-paths';

const HASH_CHARS = 16;
const HEX_RADIX = 16;
const HEX_WIDTH = 2;

export async function hashOf(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));

  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(HEX_RADIX).padStart(HEX_WIDTH, '0'))
    .join('')
    .slice(0, HASH_CHARS);
}

export const buildOf = (assetVersion: string, bundleHash: string) => `${assetVersion}:${bundleHash}`;

async function fetchBundle() {
  const response = await fetch(FEEGA_BUNDLE, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`the editor bundle answered ${response.status}`);
  }
  const text = await response.text();

  return { bundle: JSON.parse(text) as Record<string, string>, hash: await hashOf(text) };
}

let started: ReturnType<typeof fetchBundle> | undefined;

export const editorBundle = () => (started ??= fetchBundle().catch((error) => ((started = undefined), Promise.reject(error))));

export const forgetEditorBundle = () => void (started = undefined);
