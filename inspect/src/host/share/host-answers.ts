import { AskKind, NO_ANSWER, answeredOf, type Answered } from '../../../../packages/share-protocol/src/ask';
import type { ChangeRow } from '../../messages';

export type HostFacts = { root: string; selection: () => string | null; changes: () => ChangeRow[]; screenshot: () => Promise<string | null> };

export type HostAnswers = (kind: AskKind) => Promise<Answered>;

const ROOT_MARK = '.';

const ANSWERS: Record<AskKind, (facts: HostFacts) => Promise<Answered>> = {
  [AskKind.Selection]: async (facts) => ({ text: facts.selection(), png: null }),
  [AskKind.Changes]: async (facts) => {
    const rows = facts.changes();

    return { text: rows.length ? JSON.stringify(rows) : null, png: null };
  },
  [AskKind.Screenshot]: async (facts) => ({ text: null, png: await facts.screenshot() })
};

const withoutRoot = (text: string | null, root: string): string | null => {
  const bare = root.replace(/[\\/]+$/, '');

  return text === null || bare === '' ? text : text.split(`${bare}/`).join('').split(`${bare}\\`).join('').split(bare).join(ROOT_MARK);
};

export function hostAnswers(facts: HostFacts): HostAnswers {
  return async (kind) => {
    try {
      const { text, png } = answeredOf(await ANSWERS[kind](facts));

      return { text: withoutRoot(text, facts.root), png };
    } catch {
      return NO_ANSWER;
    }
  };
}
