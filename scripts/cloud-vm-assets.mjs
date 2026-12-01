import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const VIVARI_ASSETS = fileURLToPath(new URL('../node_modules/@vivari/core/dist/assets', import.meta.url));
const SERVED_AT = fileURLToPath(new URL('../static/assets', import.meta.url));
const SERVICE_WORKER = 'sw.js';

rmSync(SERVED_AT, { recursive: true, force: true });
cpSync(VIVARI_ASSETS, SERVED_AT, { recursive: true, filter: (path) => !path.endsWith(`/${SERVICE_WORKER}`) });
