const BLOCK = 512;
const NAME = { at: 0, length: 100 };
const SIZE = { at: 124, length: 12 };
const TYPE = { at: 156, length: 1 };
const PREFIX = { at: 345, length: 155 };
const OCTAL = 8;
const REGULAR_FILE = new Set(['0', '\0', '']);
const SKIPPED_DIRS = new Set(['node_modules', '.git', '.svelte-kit', '.next', 'dist']);
const PAX_PATH = 'path=';

enum EntryType {
  Pax = 'x',
  GlobalPax = 'g',
  LongName = 'L'
}

type Field = { at: number; length: number };

export type TarEntry = { path: string; data: Uint8Array };

const decoder = new TextDecoder();

const cString = (bytes: Uint8Array) => decoder.decode(bytes).replace(/\0.*$/s, '');

const field = (buf: Uint8Array, offset: number, { at, length }: Field) => cString(buf.subarray(offset + at, offset + at + length));

const paddedSize = (size: number) => Math.ceil(size / BLOCK) * BLOCK;

function paxPath(data: Uint8Array): string | undefined {
  const line = decoder.decode(data).split('\n').find((l) => l.includes(` ${PAX_PATH}`));

  return line ? line.slice(line.indexOf(PAX_PATH) + PAX_PATH.length) : undefined;
}

export function* untar(buf: Uint8Array): Generator<TarEntry> {
  let offset = 0;
  let pendingName: string | undefined;

  while (offset + BLOCK <= buf.length) {
    const name = field(buf, offset, NAME);
    if (!name) {
      return;
    }

    const size = parseInt(field(buf, offset, SIZE).trim() || '0', OCTAL);
    const type = field(buf, offset, TYPE);
    const prefix = field(buf, offset, PREFIX);
    const data = buf.subarray(offset + BLOCK, offset + BLOCK + size);
    offset += BLOCK + paddedSize(size);

    if (type === EntryType.Pax) {
      pendingName = paxPath(data);
      continue;
    }
    if (type === EntryType.LongName) {
      pendingName = cString(data);
      continue;
    }
    if (type === EntryType.GlobalPax) {
      continue;
    }

    const path = pendingName ?? (prefix ? `${prefix}/${name}` : name);
    pendingName = undefined;
    if (REGULAR_FILE.has(type)) {
      yield { path, data };
    }
  }
}

const kept = (path: string) => !path.split('/').some((part) => SKIPPED_DIRS.has(part));

export async function repoFilesOf(gzipped: ReadableStream<Uint8Array>): Promise<Record<string, Uint8Array>> {
  const tar = new Uint8Array(await new Response(gzipped.pipeThrough(new DecompressionStream('gzip') as unknown as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer());
  const files: Record<string, Uint8Array> = {};
  for (const { path: full, data } of untar(tar)) {
    const path = full.split('/').slice(1).join('/');
    if (path && kept(path)) {
      files[path] = data;
    }
  }

  return files;
}
