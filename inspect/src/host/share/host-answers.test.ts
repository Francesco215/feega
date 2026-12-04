import { describe, expect, it } from 'vitest';
import { AskKind, MAX_PNG_CHARS } from '../../../../packages/share-protocol/src/ask';
import type { ChangeRow } from '../../messages';
import { hostAnswers, type HostFacts } from './host-answers';

const ROOT = '/Users/ada/work/shop';

const row = (over: Partial<ChangeRow> = {}): ChangeRow => ({ id: 1, at: 'src/App.svelte:4:2', prop: 'color', value: 'red', scope: 'element', files: ['src/App.svelte'], time: 1, ...over });

const facts = (over: Partial<HostFacts> = {}): HostFacts => ({ root: ROOT, selection: () => null, changes: () => [], screenshot: async () => null, ...over });

describe('hostAnswers', () => {
  it('answers a selection with the context the editor holds', async () => {
    const answer = hostAnswers(facts({ selection: () => 'src/App.svelte:4:2 <h1>' }));

    expect(await answer(AskKind.Selection)).toEqual({ text: 'src/App.svelte:4:2 <h1>', png: null });
  });

  it('answers changes as the rows of the Changes tab', async () => {
    const answer = hostAnswers(facts({ changes: () => [row()] }));

    expect(JSON.parse((await answer(AskKind.Changes)).text!)).toEqual([row()]);
  });

  it('says nothing when there are no changes', async () => {
    expect(await hostAnswers(facts())(AskKind.Changes)).toEqual({ text: null, png: null });
  });

  it('answers a screenshot with the png', async () => {
    const answer = hostAnswers(facts({ screenshot: async () => 'iVBOR' }));

    expect(await answer(AskKind.Screenshot)).toEqual({ text: null, png: 'iVBOR' });
  });

  it('never sends the local path of the project', async () => {
    const answer = hostAnswers(facts({ selection: () => `${ROOT}/src/App.svelte:4:2 in ${ROOT}`, changes: () => [row({ files: [`${ROOT}/src/App.svelte`] })] }));

    expect((await answer(AskKind.Selection)).text).toBe('src/App.svelte:4:2 in .');
    expect((await answer(AskKind.Changes)).text).not.toContain('/Users/ada');
  });

  it('does not send a screenshot above the cap', async () => {
    const answer = hostAnswers(facts({ screenshot: async () => 'x'.repeat(MAX_PNG_CHARS + 1) }));

    expect(await answer(AskKind.Screenshot)).toEqual({ text: null, png: null });
  });

  it('answers nothing when the editor throws', async () => {
    const answer = hostAnswers(facts({ screenshot: async () => Promise.reject(new Error('no tab')) }));

    expect(await answer(AskKind.Screenshot)).toEqual({ text: null, png: null });
  });
});
