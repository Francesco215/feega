import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { Collection } from '../../../../../packages/library/src/collections';
import Gallery from './Gallery.svelte';
import { TEMPLATES } from './library';

const RETRO = { ...TEMPLATES[0], id: 'retro-window', collection: Collection.RetroDesktop };

const chipsOf = (body: string) => body.match(/aria-label="Collection"[\s\S]*?<\/div>/)?.[0] ?? '';

describe('the gallery collection filter', () => {
  it('offers every collection that has templates, after all', () => {
    const chips = chipsOf(render(Gallery, { props: { templates: [...TEMPLATES, RETRO] } }).body);
    expect(chips).toContain('all');
    expect(chips).toContain('Feega');
    expect(chips).toContain('retro desktop');
  });

  it('never offers an empty collection', () => {
    const onlyFeega = TEMPLATES.filter((t) => t.collection === 'feega');
    const chips = chipsOf(render(Gallery, { props: { templates: onlyFeega } }).body);
    expect(chips).toContain('Feega');
    expect(chips).not.toContain('retro desktop');
  });
});
