import type { Plugin } from 'vite';

const ISOLATED_STATIC = ['/assets/', '/vendor/'];

export const CLOUD_VM_STATIC_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Resource-Policy': 'same-origin'
};

export const isIsolatedStatic = (url: string) => ISOLATED_STATIC.some((prefix) => url.startsWith(prefix));

export function cloudVmHeaders(): Plugin {
  return {
    name: 'cloud-vm-headers',
    enforce: 'pre',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (isIsolatedStatic(req.url ?? '')) {
          Object.entries(CLOUD_VM_STATIC_HEADERS).forEach(([name, value]) => res.setHeader(name, value));
        }
        next();
      });
    }
  };
}
