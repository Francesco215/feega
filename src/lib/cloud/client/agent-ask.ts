import { isAskKind, type Answered, type AskKind } from '../../../../packages/share-protocol/src/ask';
import { AgentAsk, ToHost, ToView, type HostMessage, type ViewMessage } from '../../../../inspect/src/messages';

export type RoomQuestion = { kind: 'ask'; id: string; ask: AskKind };

export type RoomAnswer = { kind: 'answer'; id: string } & Answered;

export type PageAskerDeps = { toEditor: (message: ViewMessage) => void; toRoom: (message: RoomAnswer) => void };

const EDITOR_ASKS: Record<AskKind, AgentAsk> = {
  selection: AgentAsk.Context,
  changes: AgentAsk.Changes,
  screenshot: AgentAsk.Screenshot
};

type Answer = Extract<HostMessage, { kind: ToHost.AgentAnswer }>;

export function pageAsker({ toEditor, toRoom }: PageAskerDeps) {
  const open = new Map<number, string>();
  let next = 0;

  return {
    asked: ({ id, ask }: RoomQuestion) => {
      if (!isAskKind(ask)) {
        return;
      }
      const local = ++next;
      open.set(local, id);
      toEditor({ kind: ToView.AgentAsk, id: local, ask: EDITOR_ASKS[ask], selection: false });
    },
    answered: ({ id, text, png }: Answer) => {
      const remote = open.get(id);
      if (remote === undefined) {
        return;
      }
      open.delete(id);
      toRoom({ kind: 'answer', id: remote, text, png });
    }
  };
}
