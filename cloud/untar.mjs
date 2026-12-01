const BLOCK = 512;
const REGULAR_FILE = new Set(['0', '\0', '']);
const PAX_HEADER = 'x';
const GLOBAL_PAX_HEADER = 'g';
const LONG_NAME = 'L';

const text = (buf, start, length) => buf.subarray(start, start + length).toString('utf8').replace(/\0.*$/s, '');
const octal = (buf, start, length) => parseInt(text(buf, start, length).trim() || '0', 8);
const paddedSize = (size) => Math.ceil(size / BLOCK) * BLOCK;

function paxPath(data) {
  const line = data.toString('utf8').split('\n').find((l) => / path=/.test(l));
  return line ? line.slice(line.indexOf('path=') + 'path='.length) : undefined;
}

export function* untar(buf) {
  let offset = 0;
  let pendingName;

  while (offset + BLOCK <= buf.length) {
    const name = text(buf, offset, 100);
    if (!name) {
      return;
    }

    const size = octal(buf, offset + 124, 12);
    const type = text(buf, offset + 156, 1);
    const prefix = text(buf, offset + 345, 155);
    const data = buf.subarray(offset + BLOCK, offset + BLOCK + size);
    offset += BLOCK + paddedSize(size);

    if (type === PAX_HEADER) {
      pendingName = paxPath(data);
      continue;
    }
    if (type === LONG_NAME) {
      pendingName = data.toString('utf8').replace(/\0.*$/s, '');
      continue;
    }
    if (type === GLOBAL_PAX_HEADER) {
      continue;
    }

    const path = pendingName ?? (prefix ? `${prefix}/${name}` : name);
    pendingName = undefined;
    if (REGULAR_FILE.has(type)) {
      yield { path, data };
    }
  }
}
