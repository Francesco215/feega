import { describe, expect, it } from 'vitest';
import { AgentAsk, ToHost } from '../messages';
import { answerAsk } from './agent-ask';

import type { ChangeRow } from '../messages';

const row: ChangeRow = { id: 1, at: 'src/App.svelte:4:2', prop: 'color', value: 'red', scope: 'element', files: ['src/App.svelte'], time: 1 };

const deps = (png: string | null, text: string | null, changes: ChangeRow[] = []) => {
  const captured: boolean[] = [];
  return { captured, deps: { capture: async (selection: boolean) => (captured.push(selection), png), context: () => text, changes: () => changes } };
};

describe('answering the agent from the panel', () => {
  it('answers a screenshot ask with the picture of the tab', async () => {
    const { deps: d, captured } = deps('iVBORw0K', 'ctx');

    expect(await answerAsk({ id: 3, ask: AgentAsk.Screenshot, selection: false }, d)).toEqual({ kind: ToHost.AgentAnswer, id: 3, png: 'iVBORw0K', text: null });
    expect(captured).toEqual([false]);
  });

  it('crops to the selection when the agent asked for it', async () => {
    const { deps: d, captured } = deps('iVBORw0K', null);

    await answerAsk({ id: 4, ask: AgentAsk.Screenshot, selection: true }, d);

    expect(captured).toEqual([true]);
  });

  it('answers a context ask with the block the composer shows', async () => {
    const { deps: d, captured } = deps(null, 'Feega page\npage: /');

    expect(await answerAsk({ id: 5, ask: AgentAsk.Context, selection: false }, d)).toEqual({ kind: ToHost.AgentAnswer, id: 5, png: null, text: 'Feega page\npage: /' });
    expect(captured).toEqual([]);
  });

  it('answers with nothing when the tab cannot be drawn', async () => {
    const { deps: d } = deps(null, null);

    expect(await answerAsk({ id: 6, ask: AgentAsk.Screenshot, selection: false }, d)).toEqual({ kind: ToHost.AgentAnswer, id: 6, png: null, text: null });
  });

  it('answers a changes ask with the rows of the Changes tab', async () => {
    const { deps: d } = deps(null, null, [row]);

    const answer = await answerAsk({ id: 7, ask: AgentAsk.Changes, selection: false }, d);

    expect(answer).toMatchObject({ kind: ToHost.AgentAnswer, id: 7, png: null });
    expect(JSON.parse((answer as { text: string }).text)).toEqual([row]);
  });

  it('answers a changes ask with nothing when the tab is empty', async () => {
    const { deps: d } = deps(null, null, []);

    expect(await answerAsk({ id: 8, ask: AgentAsk.Changes, selection: false }, d)).toEqual({ kind: ToHost.AgentAnswer, id: 8, png: null, text: null });
  });
});
