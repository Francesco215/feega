import { describe, expect, it } from 'vitest';
import type { ComponentRow } from '../host/component-list';
import type { Controls } from './canvas-card';
import { EdgePreset } from './edge-presets';
import { NOT_FOUND_VALUE, pageRows, type Found } from './pages';
import { VariantGroup, pageBarOf, slugPath, variantLabelOf, variantsOf } from './params-bar';

const none: Found = { seen: [], linked: [], manual: {} };
const routes = [
  { route: '/', dynamic: false },
  { route: '/quiz/[slug]', dynamic: true, sourced: ['/quiz/identita'] }
];

const example = (line: number, props: Record<string, unknown> = {}) => ({ id: `src/p.svelte:${line}`, file: 'src/p.svelte', line, props, unresolved: [] }) as ComponentRow['examples'][number];
const row = (examples: ComponentRow['examples']): ComponentRow => ({ name: 'Card', file: 'src/Card.svelte', folder: '', uses: examples.length, examples });
const controls: Controls = [{ name: 'title', kind: 'text', required: false }];

describe('pageBarOf', () => {
  it('shows the path of a dynamic page with its param as a chip', () => {
    const bar = pageBarOf(pageRows(routes, none, '/quiz/identita'), '/quiz/identita');

    expect(bar?.parts).toEqual([
      { param: null, text: 'quiz' },
      { param: 'slug', text: 'identita' }
    ]);
    expect(bar?.row.route).toBe('/quiz/[slug]');
  });

  it('shows a not-found slug like any other value', () => {
    const path = `/quiz/${NOT_FOUND_VALUE}`;

    expect(pageBarOf(pageRows(routes, none, path), path)?.parts[1].text).toBe(NOT_FOUND_VALUE);
  });

  it('is null on a page without params', () => {
    expect(pageBarOf(pageRows(routes, none, '/'), '/')).toBeNull();
  });
});

describe('slugPath', () => {
  it('replaces one param and keeps the others', () => {
    expect(slugPath('/u/[id]/p/[post]', '/u/7/p/hi', 'post', 'yo')).toBe('/u/7/p/yo');
  });

  it('is null for an empty value', () => {
    expect(slugPath('/quiz/[slug]', '/quiz/a', 'slug', ' ')).toBeNull();
  });
});

describe('variantsOf', () => {
  it('lists Default, the usages in code, then the edge presets that change something', () => {
    const variants = variantsOf(row([example(3, { title: 'Hi' })]), undefined, controls);

    expect(variants.map((v) => [v.group, v.label])).toEqual([
      [VariantGroup.Default, 'Default'],
      [VariantGroup.Code, 'src/p.svelte:3'],
      [VariantGroup.Edge, 'Long text'],
      [VariantGroup.Edge, 'Empty']
    ]);
  });

  it('has no code group when nothing uses the component', () => {
    expect(variantsOf(row([]), undefined, controls).some((v) => v.group === VariantGroup.Code)).toBe(false);
  });

  it('leaves out an edge preset that would change nothing', () => {
    expect(variantsOf(row([example(1, { title: '' })]), undefined, controls).map((v) => v.label)).not.toContain('Empty');
  });
});

describe('variantLabelOf', () => {
  const rows = row([example(3)]);

  it('is Default until something is chosen', () => {
    expect(variantLabelOf(rows, undefined, {}, controls)).toBe('Default');
  });

  it('names the chosen example and the chosen preset', () => {
    expect(variantLabelOf(rows, 'src/p.svelte:3', {}, controls)).toBe('src/p.svelte:3');
    expect(variantLabelOf(rows, EdgePreset.LongText, {}, controls)).toBe('Long text');
  });

  it('says Custom as soon as a field was edited', () => {
    expect(variantLabelOf(rows, EdgePreset.LongText, { title: 'x' }, controls)).toBe('Custom');
  });
});
