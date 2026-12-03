import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import Page from '../../../routes/templates/[id=template]/+page.svelte';
import { load } from '../../../routes/templates/[id=template]/+page.server';
import { TEMPLATES } from './library';
import { NOTES } from './notes';

const FAMILY = /^(navbar|cta|hero|footer)(-|$)/;
const MIN_SENTENCES = 2;
const MAX_SENTENCES = 4;

const family = TEMPLATES.filter((t) => FAMILY.test(t.id));
const sentences = (text: string) => text.split(/(?<=[.!?])\s+/).filter(Boolean);

async function pageOf(id: string) {
  const data = await (load as unknown as (event: { params: { id: string } }) => Promise<Record<string, unknown>>)({ params: { id } });
  return render(Page, { props: { data } as never }).body;
}

describe('what makes each navbar, call to action, hero and footer different', () => {
  it('covers the nineteen items of the four families', () => {
    expect(family.map((t) => t.id).sort()).toHaveLength(19);
  });

  it.each(family.map((t) => t.id))('%s has two to four sentences of its own', (id) => {
    const count = sentences(NOTES[id].join(' ')).length;
    expect(count).toBeGreaterThanOrEqual(MIN_SENTENCES);
    expect(count).toBeLessThanOrEqual(MAX_SENTENCES);
  });

  it('never repeats a sentence between two items', () => {
    const all = family.flatMap((t) => sentences(NOTES[t.id].join(' ')));
    expect(new Set(all).size).toBe(all.length);
  });

  it('names no item that does not exist', () => {
    expect(Object.keys(NOTES).filter((id) => !TEMPLATES.some((t) => t.id === id))).toEqual([]);
  });

  it('is on the item page, in words that are not on its sibling', async () => {
    const [navbar, mega] = await Promise.all([pageOf('navbar'), pageOf('navbar-mega')]);
    expect(navbar).toContain(NOTES.navbar[0]);
    expect(navbar).not.toContain(NOTES['navbar-mega'][0]);
    expect(mega).toContain(NOTES['navbar-mega'][0]);
  });
});
