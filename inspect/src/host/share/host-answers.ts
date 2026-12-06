import { AGENT_RULES, AskKind, MAX_FILE_CHARS, NO_ANSWER, UNKNOWN_QUESTION, answeredOf, questionOf, type Answered, type AskArgs } from '../../../../packages/share-protocol/src/ask';
import type { ChangeRow } from '../../messages';

export type HostFacts = {
  root: string;
  selection: () => string | null;
  changes: () => ChangeRow[];
  screenshot: () => Promise<string | null>;
  read: (path: string) => Promise<string | null>;
  write: (path: string, content: string) => Promise<void>;
};

export type HostAnswers = (kind: AskKind, args?: AskArgs) => Promise<Answered>;

type Answer = { reply: (facts: HostFacts, args: AskArgs) => Promise<Answered>; scrubsRoot: boolean };

const ROOT_MARK = '.';
const WRITTEN = 'written';
const INVALID_QUESTION = 'The question needs a path inside the project, and the whole new file to write.';

const refused = (error: string): Answered => ({ text: null, png: null, error });

const ANSWERS: Record<AskKind, Answer> = {
  [AskKind.Selection]: { scrubsRoot: true, reply: async (facts) => ({ text: facts.selection(), png: null }) },
  [AskKind.Changes]: {
    scrubsRoot: true,
    reply: async (facts) => {
      const rows = facts.changes();

      return { text: rows.length ? JSON.stringify(rows) : null, png: null };
    }
  },
  [AskKind.Screenshot]: { scrubsRoot: true, reply: async (facts) => ({ text: null, png: await facts.screenshot() }) },
  [AskKind.ReadFile]: {
    scrubsRoot: false,
    reply: async (facts, { path }) => {
      const content = await facts.read(path);
      if (content === null) {
        return refused(`${path} does not exist in the open session.`);
      }

      return content.length > MAX_FILE_CHARS ? refused(`${path} is too large to send.`) : { text: content, png: null };
    }
  },
  [AskKind.WriteFile]: {
    scrubsRoot: false,
    reply: async (facts, { path, content }) => {
      await facts.write(path, content ?? '');

      return { text: WRITTEN, png: null };
    }
  }
};

const withoutRoot = (text: string | null, root: string): string | null => {
  const bare = root.replace(/[\\/]+$/, '');

  return text === null || bare === '' ? text : text.split(`${bare}/`).join('').split(`${bare}\\`).join('').split(bare).join(ROOT_MARK);
};

export function hostAnswers(facts: HostFacts): HostAnswers {
  return async (kind, args) => {
    if (!Object.hasOwn(AGENT_RULES, kind)) {
      return refused(UNKNOWN_QUESTION);
    }

    const question = questionOf(kind, args);
    if (!question.ok) {
      return refused(INVALID_QUESTION);
    }

    const { reply, scrubsRoot } = ANSWERS[kind];

    try {
      const { text, png, error } = answeredOf(await reply(facts, question.args as AskArgs));
      const answered = { text: scrubsRoot ? withoutRoot(text, facts.root) : text, png };

      return error === undefined ? answered : { ...answered, error };
    } catch (failure) {
      return scrubsRoot ? NO_ANSWER : refused((failure as Error).message);
    }
  };
}
