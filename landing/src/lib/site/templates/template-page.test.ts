import { render } from 'svelte/server';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import Page from '../../../routes/templates/[id=template]/+page.svelte';
import { load } from '../../../routes/templates/[id=template]/+page.server';
import { TEMPLATES } from './library';
import { folded } from './paths';

const PRO_IDS = readdirSync(resolve(import.meta.dirname, '../../../../../packages/library/pro')).filter((id) => !folded(TEMPLATES.find((t) => t.id === id)!));
const CLOUD = 'Included in Feega Cloud';

async function pageOf(id: string) {
  const data = await (load as unknown as (event: { params: { id: string } }) => Promise<Record<string, unknown>>)({ params: { id } });
  return { data, body: render(Page, { props: { data } as never }).body };
}

describe('the template page', () => {
  it('shows a free item live, with its code', async () => {
    const { body } = await pageOf('hero-centered');
    expect(body).toContain('<iframe');
    expect(body).toContain('tpl-code');
  });

  it('names the collection the item belongs to', async () => {
    const { body } = await pageOf('hero-centered');
    expect(body).toContain('data-collection="feega"');
  });

  it('opens a free preview full screen', async () => {
    const { body } = await pageOf('hero-centered');
    expect(body).toContain('href="/templates/preview/hero-centered.html"');
  });

  it.each(PRO_IDS)('shows the pro item %s live from the public preview over its poster, with no code', async (PRO_ID) => {
    const PRO_SOURCE_MARK = `fl-${PRO_ID}`;
    const { data, body } = await pageOf(PRO_ID);
    expect(body).toContain(`src="https://oh.feega.app/api/v1/library/pro/${PRO_ID}/preview#dark"`);
    expect(body).toContain(`href="https://oh.feega.app/api/v1/library/pro/${PRO_ID}/preview"`);
    expect(body).toContain(`/templates-shots/${PRO_ID}.webp`);
    expect(body).not.toContain('tpl-code');
    expect(body).toContain(CLOUD);
    expect(body).not.toContain(PRO_SOURCE_MARK);
    expect(JSON.stringify(data)).not.toContain(PRO_SOURCE_MARK);
  });
});
