import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const DEP_KEY_PATH = /^\/api\/depcache\/([0-9a-f]{64})$/;

export function depcacheStore(root) {
  const fileOf = (key) => join(root, key);

  const get = (key) => readFile(fileOf(key)).catch(() => null);

  async function put(key, bytes) {
    await mkdir(root, { recursive: true });
    await writeFile(fileOf(key), bytes, { flag: 'wx' }).catch((error) => {
      if (error.code !== 'EEXIST') {
        throw error;
      }
    });
  }

  return { get, put };
}
