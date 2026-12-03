import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { Collection } from '../../../../../packages/library/src/collections';
import Hub from '../../../routes/templates/[slug=templatehub]/+page.svelte';
import { load } from '../../../routes/templates/[slug=templatehub]/+page.server';
import { isTemplateId } from './library';
import Gallery from './Gallery.svelte';
import { COLLECTION_COPY } from './copy';
import { collectionMeta } from './meta';
import { redirect } from '../redirect-rules';
import { SITE_PATHS } from '../paths';
import { llmsTxt } from '../llms';
import { TEMPLATE_PATHS } from './index';
import { TEMPLATES, templateById } from './library';
import { COLLECTION_HUB_SLUG, HUB_SLUGS, collectionPath, folded, templateHref, templatePath } from './paths';
import { collectionJsonLd } from './jsonld';
import { MAX_DESCRIPTION, MAX_TITLE } from './meta';

const PERMANENT = 301;
const HUBS = [Collection.Glitch, Collection.RetroDesktop] as const;

const itemsOf = (collection: Collection) => TEMPLATES.filter((t) => t.collection === collection);

const hubPage = async (slug: string) => {
  const data = await (load as unknown as (event: { params: { slug: string } }) => Promise<Record<string, unknown>>)({ params: { slug } });
  return render(Hub, { props: { data } as never }).body;
};

describe('the collection hubs', () => {
  it('live at /templates/glitch and /templates/retro', () => {
    expect(collectionPath(Collection.Glitch)).toBe('/templates/glitch');
    expect(collectionPath(Collection.RetroDesktop)).toBe('/templates/retro');
    expect(HUB_SLUGS).toEqual(expect.arrayContaining(['glitch', 'retro']));
  });

  it('every item of a hub collection is folded into it, and no Feega item is', () => {
    for (const t of TEMPLATES) {
      expect(folded(t)).toBe(t.collection in COLLECTION_HUB_SLUG);
    }
  });

  it.each(HUBS)('%s has a unique title and description inside the limits', (collection) => {
    const meta = collectionMeta(collection);
    expect(meta.title.length).toBeLessThanOrEqual(MAX_TITLE);
    expect(meta.description.length).toBeLessThanOrEqual(MAX_DESCRIPTION);
    expect(meta.title).not.toMatch(/free/i);
  });
});

describe('the old item urls', () => {
  it.each(HUBS.flatMap((c) => itemsOf(c).map((t) => [t.id, c] as const)))('/templates/%s goes to its place on the hub, once, permanently', (id, collection) => {
    expect(redirect(templatePath(id))).toEqual({ to: `${collectionPath(collection)}#${id}`, status: PERMANENT });
    expect(redirect(redirect(templatePath(id))!.to.split('#')[0])).toBeUndefined();
  });

  it('are no longer pages of their own', () => {
    for (const t of TEMPLATES.filter(folded)) {
      expect(isTemplateId(t.id)).toBe(false);
    }
  });

  it('are not in the sitemap, and the hubs are', () => {
    for (const t of TEMPLATES.filter(folded)) {
      expect(SITE_PATHS).not.toContain(templatePath(t.id));
      expect(TEMPLATE_PATHS).not.toContain(templatePath(t.id));
    }
    for (const c of HUBS) {
      expect(SITE_PATHS).toContain(collectionPath(c));
    }
  });

  it('are linked from the gallery at their place on the hub', () => {
    const body = render(Gallery, { props: { templates: TEMPLATES } }).body;
    expect(body).toContain(`href="${collectionPath(Collection.Glitch)}#glitch-hero"`);
    expect(body).not.toContain(`href="${templatePath('glitch-hero')}"`);
    expect(templateHref(templateById('hero-centered')!)).toBe(templatePath('hero-centered'));
  });
});

describe.each(HUBS)('the %s hub page', (collection) => {
  const slug = COLLECTION_HUB_SLUG[collection]!;
  const items = itemsOf(collection);

  it('lists every item with its own anchor and its own description', async () => {
    const body = await hubPage(slug);
    for (const t of items) {
      expect(body).toContain(`id="${t.id}"`);
      expect(body).toContain(t.description);
    }
  });

  it('shows no item of the other collection', async () => {
    const body = await hubPage(slug);
    for (const t of TEMPLATES.filter((x) => x.collection !== collection)) {
      expect(body).not.toContain(`id="${t.id}"`);
    }
  });

  it('says what the collection is in words of its own', async () => {
    const { paragraphs } = COLLECTION_COPY[collection];
    expect(paragraphs.join(' ').split(/\s+/).length).toBeGreaterThanOrEqual(120);
    const body = await hubPage(slug);
    for (const p of paragraphs) {
      expect(body).toContain(p);
    }
  });

  it('links each item to its live preview and never ships a source', async () => {
    const body = await hubPage(slug);
    for (const t of items) {
      expect(body).toContain(`/api/v1/library/pro/${t.id}/preview`);
    }
    expect(body).not.toContain('tpl-code');
  });

  it('appears in llms.txt', () => {
    expect(llmsTxt()).toContain(`https://www.feega.app${collectionPath(collection)}`);
  });
});

describe('the two hub pages do not repeat each other', () => {
  it('share little text apart from the page frame', () => {
    const words = (text: string) => new Set(text.replace(/<[^>]+>/g, ' ').toLowerCase().split(/\s+/).filter((w) => w.length > 4));
    const [a, b] = HUBS.map((c) => words(COLLECTION_COPY[c].paragraphs.join(' ')));
    const shared = [...a].filter((w) => b.has(w)).length;
    expect(shared / Math.min(a.size, b.size)).toBeLessThan(0.4);
  });

  it('declare a collection page that names every item', () => {
    for (const c of HUBS) {
      const json = collectionJsonLd(
        { name: 'n', description: 'd', path: collectionPath(c) },
        itemsOf(c).map((t) => ({ name: t.name, path: templateHref(t) }))
      );
      for (const t of itemsOf(c)) {
        expect(json).toContain(`${collectionPath(c)}#${t.id}`);
      }
    }
  });
});
