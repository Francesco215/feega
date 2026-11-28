import { describe, expect, it } from 'vitest';
import type { ComponentRow } from '../host/component-list';
import { Listing, emptyText, withExamples } from './components-load';

const row = (name: string, file = `src/${name}.svelte`): ComponentRow => ({ name, file, folder: '', uses: 1, examples: [] });
const example = { id: 'a:1', file: 'a', line: 1, props: {}, unresolved: [] };

describe('emptyText', () => {
  it('says loading until the first scan arrives, never the empty message', () => {
    expect(emptyText(Listing.Loading, false)).toBe('Loading components…');
  });

  it('says none found only after a finished scan with no rows', () => {
    expect(emptyText(Listing.Done, false)).toBe('No components found in this project.');
  });

  it('says no match when rows exist but the search hides them', () => {
    expect(emptyText(Listing.Done, true)).toBe('No component matches.');
  });
});

describe('withExamples', () => {
  it('fills the examples of the matching component only', () => {
    const rows = withExamples([row('A'), row('B')], { file: 'src/B.svelte', name: 'B', examples: [example] });

    expect(rows.map((r) => r.examples.length)).toEqual([0, 1]);
  });
});
