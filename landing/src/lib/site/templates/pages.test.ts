import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { Collection } from '../../../../../packages/library/src/collections';
import Page from '../../../routes/templates/[id=template]/+page.svelte';
import { load } from '../../../routes/templates/[id=template]/+page.server';
import { allSitemapsXml } from '../sitemap';
import Gallery from './Gallery.svelte';
import { PREVIEWABLE, TEMPLATES, templateById } from './library';
import Hub from '../../../routes/templates/[slug=templatehub]/+page.svelte';
import { load as loadHub } from '../../../routes/templates/[slug=templatehub]/+page.server';
import { VideoFormat, proPosterPath, proVideoPath, shotPath, templateHref } from './paths';
import { previewDocument } from './preview';
import { TOKENS_CSS, previewParts } from './sources';
import { Category, Theme, Tier } from './template';

const STATIC = resolve(import.meta.dirname, '../../../../static');
const PAGE_IDS = ['landing', 'glitch-landing'];

async function pageOf(id: string) {
  const data = await (load as unknown as (event: { params: { id: string } }) => Promise<Record<string, unknown>>)({ params: { id } });
  return render(Page, { props: { data } as never }).body;
}

describe('composed pages on the site', () => {
  it('lists every composed page in the gallery as a page', () => {
    for (const id of PAGE_IDS) {
      expect(templateById(id)?.category).toBe(Category.Page);
    }
    expect(render(Gallery, { props: { templates: TEMPLATES } }).body).toContain(`href="${templateHref(templateById('glitch-landing')!)}"`);
  });

  it('is pro when any part is pro', () => {
    expect(templateById('glitch-landing')!.tier).toBe(Tier.Pro);
    expect(templateById('landing')!.tier).toBe(Tier.Free);
  });

  it('sits in the collection of its manifest', () => {
    expect(templateById('glitch-landing')!.collection).toBe(Collection.Glitch);
    expect(templateById('landing')!.collection).toBe(Collection.Feega);
  });

  it('shows a free page live like any template, with no parts list and no code', async () => {
    const body = await pageOf('landing');
    expect(body).toContain('<iframe');
    expect(body).not.toContain('data-parts');
  });

  it('previews a free page as its parts stacked, in order', async () => {
    const landing = templateById('landing')!;
    expect(PREVIEWABLE).toContain(landing);
    const html = previewDocument(landing, await previewParts(landing), TOKENS_CSS);
    expect(html.indexOf('fl-navbar')).toBeGreaterThan(-1);
    expect(html.indexOf('fl-navbar')).toBeLessThan(html.indexOf('fl-footer'));
  });

  it('links a pro page to its live preview on the public host, never to the static site', async () => {
    expect(PREVIEWABLE.map((t) => t.id)).not.toContain('glitch-landing');
    const data = await (loadHub as unknown as (event: { params: { slug: string } }) => Promise<Record<string, unknown>>)({ params: { slug: 'glitch' } });
    const body = render(Hub, { props: { data } as never }).body;
    expect(body).toContain('href="https://oh.feega.app/api/v1/library/pro/glitch-landing/preview"');
  });

  it('has its shots and, when pro, its poster and video', () => {
    const files = PAGE_IDS.flatMap((id) => [shotPath(id, Theme.Light), shotPath(id, Theme.Dark)]);
    files.push(proPosterPath('glitch-landing'), proVideoPath('glitch-landing', VideoFormat.Mp4), proVideoPath('glitch-landing', VideoFormat.Webm));
    for (const file of files) {
      expect(existsSync(resolve(STATIC, file.slice(1))), file).toBe(true);
    }
  });

  it('is in the sitemap through the hub of its collection', () => {
    expect(allSitemapsXml()).toContain('/templates/glitch</loc>');
    expect(allSitemapsXml()).not.toContain('/templates/glitch-landing');
  });
});
