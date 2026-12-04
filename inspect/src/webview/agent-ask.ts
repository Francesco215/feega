import { AgentAsk, ToHost, type ChangeRow, type HostMessage } from '../messages';

type Ask = { id: number; ask: AgentAsk; selection: boolean };

type AskDeps = { capture: (selection: boolean) => Promise<string | null>; context: () => string | null; changes: () => ChangeRow[] };

type Answer = Extract<HostMessage, { kind: ToHost.AgentAnswer }>;

const rowsText = (rows: ChangeRow[]) => (rows.length ? JSON.stringify(rows) : null);

export async function answerAsk({ id, ask, selection }: Ask, deps: AskDeps): Promise<Answer> {
  const answer = (png: string | null, text: string | null): Answer => ({ kind: ToHost.AgentAnswer, id, png, text });
  const answers: Record<AgentAsk, () => Promise<Answer> | Answer> = {
    [AgentAsk.Screenshot]: async () => answer(await deps.capture(selection), null),
    [AgentAsk.Context]: () => answer(null, deps.context()),
    [AgentAsk.Changes]: () => answer(null, rowsText(deps.changes()))
  };

  return answers[ask]();
}
