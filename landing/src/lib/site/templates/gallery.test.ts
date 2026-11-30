import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { Collection } from '../../../../../packages/library/src/collections';
import Gallery from './Gallery.svelte';
import { TEMPLATES } from './library';

const RETRO = { ...TEMPLATES[0], id: 'retro-window', collection: Collection.RetroDesktop };

const optionsOf = (body: string) => body.match(/<select[^>]*aria-label="Collection"[\s\S]*?<\/select>/)?.[0] ?? '';

describe('the gallery collection filter', () => {
  it('offers every collection that has templates, after all', () => {
    const options = optionsOf(render(Gallery, { props: { templates: [...TEMPLATES, RETRO] } }).body);
    expect(options).toContain(`all (${TEMPLATES.length + 1})`);
    expect(options).toContain('Feega');
    expect(options).toContain('retro desktop');
  });

  it('never offers an empty collection', () => {
    const onlyFeega = TEMPLATES.filter((t) => t.collection === 'feega');
    const options = optionsOf(render(Gallery, { props: { templates: onlyFeega } }).body);
    expect(options).toContain('Feega');
    expect(options).not.toContain('retro desktop');
  });
});
