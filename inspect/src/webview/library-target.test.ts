import { describe, expect, it } from 'vitest';
import { AddPlace } from '@feega/live-edit/add-node';
import type { LayerNode, Source } from '../messages';
import { libraryTarget } from './library-target';

const src = (file: string, line = 1): Source => ({ file, line, col: 1 });
const node = (tag: string, source: Source | null, children: LayerNode[] = []): LayerNode => ({ name: tag, tag, display: 'block', direction: '', position: '', source, component: false, count: 1, instance: 0, children });
const page = (...body: LayerNode[]) => [node('html', src('(html)', 0), [node('head', null), node('body', src('(page)', 0), body)])];

describe('libraryTarget', () => {
  it('inserts after the selection when there is one', () => {
    expect(libraryTarget(src('a.svelte', 3), page())).toEqual({ target: src('a.svelte', 3), place: AddPlace.After });
  });

  it('appends inside main when nothing is selected', () => {
    const tree = page(node('header', src('a.svelte', 1)), node('div', src('a.svelte', 2), [node('main', src('a.svelte', 3))]));

    expect(libraryTarget(null, tree)).toEqual({ target: src('a.svelte', 3), place: AddPlace.Child });
  });

  it('goes after the last element of the page when there is no main', () => {
    const tree = page(node('header', src('a.svelte', 1)), node('footer', src('a.svelte', 9)));

    expect(libraryTarget(null, tree)).toEqual({ target: src('a.svelte', 9), place: AddPlace.After });
  });

  it('has no target on a page with no mapped element', () => {
    expect(libraryTarget(null, page())).toBeNull();
  });
});
