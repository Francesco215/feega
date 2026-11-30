import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { Collection } from '../../../../../packages/library/src/collections';
import Page from '../../../routes/templates/[id=template]/+page.svelte';
import { load } from '../../../routes/templates/[id=template]/+page.server';
import { sitemapXml } from '../sitemap';
import Gallery from './Gallery.svelte';
import { PREVIEWABLE, TEMPLATES, templateById } from './library';
import { VideoFormat, proPosterPath, proVideoPath, shotPath, templatePath } from './paths';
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
    expect(render(Gallery, { props: { templates: TEMPLATES } }).body).toContain(`href="${templatePath('glitch-landing')}"`);
  });

  it('is pro when any part is pro', () => {
    expect(templateById('glitch-landing')!.tier).toBe(Tier.Pro);
    expect(templateById('landing')!.tier).toBe(Tier.Free);
  });

  it('sits in the collection of its manifest', () => {
    expect(templateById('glitch-landing')!.collection).toBe(Collection.Glitch);
    expect(templateById('landing')!.collection).toBe(Collection.Feega);
  });

  it('lists its parts on its page, each linking to the part page', async () => {
    const body = await pageOf('landing');
    for (const part of templateById('landing')!.parts) {
      expect(body).toContain(`href="${templatePath(part)}"`);
    }
  });

  it('previews a free page as its parts stacked, in order', async () => {
    const landing = templateById('landing')!;
    expect(PREVIEWABLE).toContain(landing);
    const html = previewDocument(landing, await previewParts(landing), TOKENS_CSS);
    expect(html.indexOf('fl-navbar')).toBeGreaterThan(-1);
    expect(html.indexOf('fl-navbar')).toBeLessThan(html.indexOf('fl-footer'));
  });

  it('keeps a pro page closed: no live preview, a looping video instead', async () => {
    expect(PREVIEWABLE.map((t) => t.id)).not.toContain('glitch-landing');
    const body = await pageOf('glitch-landing');
    expect(body).not.toContain('<iframe');
    expect(body).toContain('<video');
  });

  it('has its shots and, when pro, its poster and video', () => {
    const files = PAGE_IDS.flatMap((id) => [shotPath(id, Theme.Light), shotPath(id, Theme.Dark)]);
    files.push(proPosterPath('glitch-landing'), proVideoPath('glitch-landing', VideoFormat.Mp4), proVideoPath('glitch-landing', VideoFormat.Webm));
    for (const file of files) {
      expect(existsSync(resolve(STATIC, file.slice(1))), file).toBe(true);
    }
  });

  it('is in the sitemap', () => {
    expect(sitemapXml()).toContain('/templates/glitch-landing');
  });
});
