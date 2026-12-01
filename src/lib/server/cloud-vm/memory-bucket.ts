import { previewStoreOf, type Bucket, type PreviewStore } from './previews';

const UPLOAD = 'https://storage.example/upload/';

export function memoryBucket() {
  const objects = new Map<string, Uint8Array>();
  const bucket: Bucket = {
    put: async (path, bytes) => void objects.set(path, bytes),
    get: async (path) => objects.get(path) ?? null,
    remove: async (paths) => paths.forEach((path) => objects.delete(path)),
    uploadUrl: async (path) => `${UPLOAD}${path}`,
    sizeOf: async (path) => objects.get(path)?.byteLength ?? null
  };
  const upload = (url: string, bytes: Uint8Array) => void objects.set(url.slice(UPLOAD.length), bytes);

  return { bucket, upload };
}

export async function uploaded(files: Record<string, Uint8Array | string>, { days = 7, owner = 'u1' } = {}) {
  const { bucket, upload } = memoryBucket();
  const store: PreviewStore = previewStoreOf(bucket);
  const bytes = Object.fromEntries(Object.entries(files).map(([path, content]) => [path, typeof content === 'string' ? new TextEncoder().encode(content) : content]));
  const sizes = Object.fromEntries(Object.entries(bytes).map(([path, content]) => [path, content.byteLength]));
  const { id, uploads } = await store.begin({ owner, repo: 'ada/app', days, sizes });
  uploads.forEach(({ path, url }) => upload(url, bytes[path]));

  return { store, bucket, id, uploads, upload, sizes };
}
