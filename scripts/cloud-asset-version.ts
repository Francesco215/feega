import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

type Asset = { name: string; bytes: Uint8Array };

const VIVARI_ASSETS = fileURLToPath(new URL('../node_modules/@vivari/core/dist/assets', import.meta.url));
const VERSION_CHARS = 16;

export function assetVersionOf(assets: Asset[]): string {
  const hash = createHash('sha256');
  for (const { name, bytes } of [...assets].sort((a, b) => a.name.localeCompare(b.name))) {
    hash.update(`${name}\n${bytes.byteLength}\n`);
    hash.update(bytes);
  }

  return hash.digest('hex').slice(0, VERSION_CHARS);
}

function assetsIn(dir: string): Asset[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const full = join(entry.parentPath, entry.name);
      return { name: relative(dir, full), bytes: readFileSync(full) };
    });
}

export function cloudAssetVersionDefine(dir = VIVARI_ASSETS): Record<string, string> {
  return { 'import.meta.env.VITE_CLOUD_ASSET_VERSION': JSON.stringify(assetVersionOf(assetsIn(dir))) };
}
