export type Cause = { name: string; message: string; frames: string[]; status?: number };

export class Refusal extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'Refusal';
  }
}

export const FAILURE_EVENT = 'feega-failure';

const MAX_FRAMES = 3;
const DEFAULT_NAME = 'Error';

function messageOf(error: unknown): string {
  if (error instanceof Error) {
    return error.message || error.name;
  }
  if (typeof error === 'string') {
    return error;
  }

  return JSON.stringify(error) ?? String(error);
}

function framesOf(error: unknown, message: string): string[] {
  const stack = error instanceof Error ? (error.stack ?? '') : '';
  const header = `${error instanceof Error ? error.name : ''}: ${message}`;
  const body = stack.startsWith(header) ? stack.slice(header.length) : stack;

  return body
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, MAX_FRAMES);
}

export function causeOf(error: unknown): Cause {
  const message = messageOf(error);
  const name = error instanceof Error && error.name ? error.name : DEFAULT_NAME;
  const status = error instanceof Refusal ? error.status : undefined;

  return { name, message, frames: framesOf(error, message), ...(status === undefined ? {} : { status }) };
}

export const causeLine = ({ name, message }: Cause) => `${name}: ${message.split('\n')[0]}`;
