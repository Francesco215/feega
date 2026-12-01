import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { repoFilesOf, untar } from './repo-files';

const BLOCK = 512;

function entry(name: string, body: string, type = '0'): Uint8Array {
  const data = new TextEncoder().encode(body);
  const header = new Uint8Array(BLOCK);
  header.set(new TextEncoder().encode(name), 0);
  header.set(new TextEncoder().encode(data.length.toString(8).padStart(11, '0')), 124);
  header.set(new TextEncoder().encode(type), 156);
  const padded = new Uint8Array(Math.ceil(data.length / BLOCK) * BLOCK);
  padded.set(data);

  return new Uint8Array([...header, ...padded]);
}

const tarOf = (...entries: Uint8Array[]) => new Uint8Array([...entries.flatMap((e) => [...e]), ...new Uint8Array(BLOCK * 2)]);

describe('untar', () => {
  it('yields regular files with their bytes and skips directories', () => {
    const files = [...untar(tarOf(entry('top/', '', '5'), entry('top/a.txt', 'hello')))];

    expect(files.map((f) => [f.path, new TextDecoder().decode(f.data)])).toEqual([['top/a.txt', 'hello']]);
  });

  it('takes the long name of a GNU long-name entry', () => {
    const long = `top/${'x'.repeat(120)}.ts`;

    expect([...untar(tarOf(entry('././@LongLink', long, 'L'), entry('short', 'body')))].map((f) => f.path)).toEqual([long]);
  });
});

describe('repoFilesOf', () => {
  it('drops the archive top folder and build or dependency folders', async () => {
    const gz = gzipSync(tarOf(entry('ada-site-1a2b/src/App.svelte', '<h1/>'), entry('ada-site-1a2b/node_modules/x/index.js', 'x'), entry('ada-site-1a2b/.svelte-kit/out.js', 'y')));
    const files = await repoFilesOf(new Response(gz).body as ReadableStream<Uint8Array>);

    expect(Object.keys(files)).toEqual(['src/App.svelte']);
    expect(new TextDecoder().decode(files['src/App.svelte'])).toBe('<h1/>');
  });
});
