import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProLatest, ProStore } from '$lib/server/library/pro-library';

const mocks = vi.hoisted(() => ({ store: null as unknown }));

vi.mock('$lib/server/library/storage-store', () => ({ storageStore: () => mocks.store }));

import { GET } from './+server';

const LATEST: ProLatest = { id: 'glitch-cta', version: 'v1', frameworks: { svelte: ['GlitchCta.svelte'], html: ['index.html', 'style.css'] } };

function bucket(contents: Record<string, string>): ProStore & { reads: string[] } {
  const reads: string[] = [];

  return {
    reads,
    async latest(id) {
      reads.push(`latest:${id}`);

      return id === LATEST.id ? LATEST : null;
    },
    async file(id, version, framework, path) {
      reads.push(`${id}/${version}/${framework}/${path}`);

      return contents[`${framework}/${path}`] ?? null;
    }
  };
}

const get = (id: string) => GET({ params: { id } } as never) as Promise<Response>;

describe('GET /api/v1/library/pro/:id/preview', () => {
  let store: ReturnType<typeof bucket>;

  beforeEach(() => {
    store = bucket({ 'html/index.html': '<section class="fl-glitch-cta">cta</section>', 'html/style.css': '.fl-glitch-cta{color:red}', 'svelte/GlitchCta.svelte': '<script>secret</script>' });
    mocks.store = store;
  });

  it('serves the rendered item to anyone, without sign-in', async () => {
    const response = await get('glitch-cta');
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(html).toContain('<section class="fl-glitch-cta">cta</section>');
    expect(html).toContain('.fl-glitch-cta{color:red}');
    expect(html).toContain('feega-preview-height');
    expect(html).toContain('Glitch CTA');
  });

  it('reads only the html variant, never a framework source', async () => {
    const html = await (await get('glitch-cta')).text();

    expect(html).not.toContain('secret');
    expect(store.reads.filter((read) => read.includes('/svelte/'))).toEqual([]);
  });

  it('keeps search engines out and lets the CDN cache it', async () => {
    const response = await get('glitch-cta');

    expect(response.headers.get('x-robots-tag')).toBe('noindex');
    expect(response.headers.get('cache-control')).toContain('s-maxage=');
    expect(await response.text()).toContain('<meta name="robots" content="noindex" />');
  });

  it('answers not found for an id outside the pro library, without reading the bucket', async () => {
    const response = await get('hero-centered');

    expect(response.status).toBe(404);
    expect(store.reads).toEqual([]);
  });

  it('stacks the parts of a pro page', async () => {
    mocks.store = {
      async latest(id: string) {
        return { id, version: 'v1', frameworks: { html: ['index.html', 'style.css'] } };
      },
      async file(id: string, _version: string, _framework: string, path: string) {
        return path === 'index.html' ? `<section>${id}</section>` : `.${id}{}`;
      }
    };
    const html = await (await get('glitch-landing')).text();

    expect(html.indexOf('<section>glitch-hero</section>')).toBeGreaterThan(0);
    expect(html.indexOf('<section>glitch-footer</section>')).toBeGreaterThan(html.indexOf('<section>glitch-hero</section>'));
    expect(html).toContain('.glitch-cta{}');
    expect(html).toContain('Glitch landing');
  });

  it('answers not found when the item was never uploaded', async () => {
    mocks.store = bucket({});

    expect((await get('glitch-cta')).status).toBe(404);
  });
});
