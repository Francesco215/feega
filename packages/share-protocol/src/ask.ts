import { Access, guardedPath } from './file-path';

export enum AskKind {
  Selection = 'selection',
  Changes = 'changes',
  Screenshot = 'screenshot',
  ReadFile = 'read_file',
  WriteFile = 'write_file'
}

export type Answered = { text: string | null; png: string | null; error?: string };

export type AskArgs = { path: string; content?: string };

export const ASK_PATH = '/ask';
export const ASK_TIMEOUT_MS = 20_000;
export const MAX_PNG_CHARS = 1_500_000;
export const MAX_FILE_CHARS = 1_000_000;
export const ASK_KINDS: readonly string[] = Object.values(AskKind);
export const NO_ANSWER: Answered = { text: null, png: null };

export const isAskKind = (value: unknown): value is AskKind => typeof value === 'string' && ASK_KINDS.includes(value);

export function answeredOf(value: unknown): Answered {
  const given = value as Partial<Record<keyof Answered, unknown>> | null;
  const text = typeof given?.text === 'string' ? given.text : null;
  const png = typeof given?.png === 'string' && given.png.length <= MAX_PNG_CHARS ? given.png : null;
  const error = typeof given?.error === 'string' ? given.error : null;

  return error === null ? { text, png } : { text, png, error };
}

export function argsOf(value: unknown, access: Access): AskArgs | null {
  const given = value as { path?: unknown; content?: unknown } | null;
  const path = guardedPath(given?.path, access);
  const content = given?.content;
  if (!path.ok || (content !== undefined && (typeof content !== 'string' || content.length > MAX_FILE_CHARS))) {
    return null;
  }

  return content === undefined ? { path: path.path } : { path: path.path, content };
}

enum Needs {
  Nothing,
  Path,
  PathAndContent
}

const NEEDS: Record<AskKind, Needs> = {
  [AskKind.Selection]: Needs.Nothing,
  [AskKind.Changes]: Needs.Nothing,
  [AskKind.Screenshot]: Needs.Nothing,
  [AskKind.ReadFile]: Needs.Path,
  [AskKind.WriteFile]: Needs.PathAndContent
};

export type Question = { ok: true; args?: AskArgs } | { ok: false };

export function questionOf(kind: AskKind, body: unknown): Question {
  const needs = NEEDS[kind];
  if (needs === Needs.Nothing) {
    return { ok: true };
  }

  const args = argsOf(body, needs === Needs.PathAndContent ? Access.Write : Access.Read);
  const complete = args !== null && (needs === Needs.Path || args.content !== undefined);

  return complete ? { ok: true, args } : { ok: false };
}
