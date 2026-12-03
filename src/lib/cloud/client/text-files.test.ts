import { describe, expect, it } from 'vitest';
import { detached, isText, onlyText } from './text-files';

const bytes = (...values: number[]) => new Uint8Array(values);
const encoded = (text: string) => new TextEncoder().encode(text);

describe('which files are text', () => {
  it('is text when no byte is zero', () => {
    expect(isText(encoded('export const a = 1;\n'))).toBe(true);
  });

  it('is text when empty', () => {
    expect(isText(bytes())).toBe(true);
  });

  it('is binary when a zero byte shows up early', () => {
    expect(isText(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00))).toBe(false);
  });
});

describe('the files a patch can be made of', () => {
  it('keeps source and drops images', () => {
    const files = { 'src/a.ts': encoded('a'), 'static/logo.png': bytes(0x89, 0x50, 0x00), 'README.md': encoded('# hi') };

    expect(Object.keys(onlyText(files))).toEqual(['src/a.ts', 'README.md']);
  });

  it('does not copy the bytes', () => {
    const source = encoded('a');

    expect(onlyText({ a: source }).a).toBe(source);
  });
});

describe('files cut loose from the archive they came from', () => {
  it('owns its own buffer, so the archive can be freed', () => {
    const archive = encoded('xxHELLOxx');
    const view = archive.subarray(2, 7);

    const loose = detached({ 'hello.txt': view })['hello.txt'];

    expect(new TextDecoder().decode(loose)).toBe('HELLO');
    expect(loose.buffer).not.toBe(archive.buffer);
    expect(loose.buffer.byteLength).toBe(5);
  });
});
