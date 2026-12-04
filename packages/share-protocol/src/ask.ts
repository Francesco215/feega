export enum AskKind {
  Selection = 'selection',
  Changes = 'changes',
  Screenshot = 'screenshot'
}

export type Answered = { text: string | null; png: string | null };

export const ASK_PATH = '/ask';
export const ASK_TIMEOUT_MS = 20_000;
export const MAX_PNG_CHARS = 1_500_000;
export const ASK_KINDS: readonly string[] = Object.values(AskKind);
export const NO_ANSWER: Answered = { text: null, png: null };

export const isAskKind = (value: unknown): value is AskKind => typeof value === 'string' && ASK_KINDS.includes(value);

export function answeredOf(value: unknown): Answered {
  const given = value as Partial<Record<keyof Answered, unknown>> | null;
  const text = typeof given?.text === 'string' ? given.text : null;
  const png = typeof given?.png === 'string' && given.png.length <= MAX_PNG_CHARS ? given.png : null;

  return { text, png };
}
