import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import Hub from '../../../routes/templates/[slug=templatehub]/+page.svelte';
import { load } from '../../../routes/templates/[slug=templatehub]/+page.server';
import { BEHAVIOUR_IDS, FRAMEWORK_COPY } from './copy';
import { TEMPLATES } from './library';
import { HUB_FRAMEWORKS } from './paths';
import { codeOf } from './sources';
import { Category, Framework, Tier } from './template';

const BEHAVIOUR_MARK: Readonly<Record<string, RegExp>> = {
  [Framework.Svelte]: /<script/,
  [Framework.React]: /useEffect|useRef/,
  [Framework.Vue]: /<script setup/,
  [Framework.Astro]: /\n<script>/
};

const FALSE_CLAIMS = [/\$state/, /\$derived/, /useState/, /useId/, /four (that|with|stateful)/i, /No item touches window or document/];

const pageOf = async (slug: string) => {
  const data = await (load as unknown as (event: { params: { slug: string } }) => Promise<Record<string, unknown>>)({ params: { slug } });
  return render(Hub, { props: { data } as never }).body;
};

const text = (html: string) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ');

const shingles = (html: string, size = 6) => {
  const words = text(html).toLowerCase().split(/\s+/).filter(Boolean);
  return new Set(words.slice(0, words.length - size).map((_, i) => words.slice(i, i + size).join(' ')));
};

const free = TEMPLATES.filter((t) => t.tier === Tier.Free && t.category !== Category.Page);

describe('what the framework pages say about behaviour', () => {
  it.each(HUB_FRAMEWORKS)('%s: the items named as having behaviour are exactly the ones whose code has it', async (framework) => {
    const found: string[] = [];
    for (const t of free) {
      const files = (await codeOf(t))[framework];
      if (files.some((f) => BEHAVIOUR_MARK[framework].test(f.code))) {
        found.push(t.id);
      }
    }
    expect(found.sort()).toEqual([...BEHAVIOUR_IDS].sort());
  });

  it.each(HUB_FRAMEWORKS)('%s names the count of items with behaviour and claims nothing the code does not do', (framework) => {
    const copy = FRAMEWORK_COPY[framework];
    const all = [copy.lead, ...copy.sections.flatMap((s) => s.paragraphs), ...copy.faq.map((f) => f.a)].join(' ');
    expect(all).toMatch(/seven/);
    for (const claim of FALSE_CLAIMS) {
      expect(all).not.toMatch(claim);
    }
  });
});

describe('the framework pages', () => {
  it.each(HUB_FRAMEWORKS)('%s shows the items with behaviour, not the whole library', async (framework) => {
    const body = await pageOf(framework);
    const cards = body.match(/class="tpl-card"/g) ?? [];
    expect(cards).toHaveLength(BEHAVIOUR_IDS.length);
    for (const id of BEHAVIOUR_IDS) {
      expect(body).toContain(`/templates/${id}?framework=${framework}`);
    }
  });

  it.each(HUB_FRAMEWORKS)('%s shows the real modal file of its own framework', async (framework) => {
    const body = await pageOf(framework);
    const marks: Record<string, string> = {
      [Framework.Svelte]: 'let dialog: HTMLDialogElement;',
      [Framework.React]: "from 'react'",
      [Framework.Vue]: "from 'vue'",
      [Framework.Astro]: 'data-ready'
    };
    expect(body).toContain(marks[framework]);
    for (const other of HUB_FRAMEWORKS.filter((f) => f !== framework)) {
      expect(body).not.toContain(marks[other]);
    }
  });

  it('share little text between two of them', async () => {
    const pages = await Promise.all(HUB_FRAMEWORKS.map(pageOf));
    const sets = pages.map((p) => shingles(p));
    for (let i = 0; i < sets.length; i++) {
      for (let j = i + 1; j < sets.length; j++) {
        const shared = [...sets[i]].filter((s) => sets[j].has(s)).length;
        expect(shared / Math.min(sets[i].size, sets[j].size)).toBeLessThan(0.4);
      }
    }
  });
});
