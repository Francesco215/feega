import { describe, expect, it, vi } from 'vitest';
import { AskKind, MAX_FILE_CHARS, MAX_PNG_CHARS, UNKNOWN_QUESTION } from '../../../../packages/share-protocol/src/ask';
import type { ChangeRow } from '../../messages';
import { hostAnswers, type HostFacts } from './host-answers';

const ROOT = '/Users/ada/work/shop';

const row = (over: Partial<ChangeRow> = {}): ChangeRow => ({ id: 1, at: 'src/App.svelte:4:2', prop: 'color', value: 'red', scope: 'element', files: ['src/App.svelte'], time: 1, ...over });

const facts = (over: Partial<HostFacts> = {}): HostFacts => ({ root: ROOT, selection: () => null, changes: () => [], screenshot: async () => null, read: async () => null, write: async () => undefined, ...over });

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

  it('reads a file of the working copy', async () => {
    const read = vi.fn(async () => 'export const a = 1;\n');

    expect(await hostAnswers(facts({ read }))(AskKind.ReadFile, { path: 'src/a.ts' })).toEqual({ text: 'export const a = 1;\n', png: null });
    expect(read).toHaveBeenCalledWith('src/a.ts');
  });

  it('says why a file cannot be read', async () => {
    expect(await hostAnswers(facts())(AskKind.ReadFile, { path: 'src/a.ts' })).toEqual({ text: null, png: null, error: 'src/a.ts does not exist in the open session.' });
  });

  it('writes a file through the editor and confirms it', async () => {
    const write = vi.fn(async () => undefined);

    expect(await hostAnswers(facts({ write }))(AskKind.WriteFile, { path: 'src/a.ts', content: 'x' })).toEqual({ text: 'written', png: null });
    expect(write).toHaveBeenCalledWith('src/a.ts', 'x');
  });

  it('carries the reason the editor refused a write', async () => {
    const write = async () => Promise.reject(new Error('outside the workspace'));

    expect(await hostAnswers(facts({ write }))(AskKind.WriteFile, { path: 'src/a.ts', content: 'x' })).toEqual({ text: null, png: null, error: 'outside the workspace' });
  });

  it.each([[AskKind.ReadFile, { path: '.env' }], [AskKind.WriteFile, { path: '../x', content: 'x' }], [AskKind.WriteFile, { path: 'a.ts' }], [AskKind.ReadFile, undefined]])('never touches the disk for %s %j', async (kind, args) => {
    const read = vi.fn(async () => 'secret');
    const write = vi.fn(async () => undefined);

    const answer = await hostAnswers(facts({ read, write }))(kind, args as never);

    expect(answer.error).toBeTruthy();
    expect(read).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  });

  it('does not send a file above the cap', async () => {
    const answer = await hostAnswers(facts({ read: async () => 'x'.repeat(MAX_FILE_CHARS + 1) }))(AskKind.ReadFile, { path: 'big.txt' });

    expect(answer).toEqual({ text: null, png: null, error: 'big.txt is too large to send.' });
  });

  it('refuses a question the agent rules do not list', async () => {
    expect(await hostAnswers(facts())('files' as AskKind)).toEqual({ text: null, png: null, error: UNKNOWN_QUESTION });
  });
});
