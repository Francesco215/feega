import { randomBytes } from 'node:crypto';
import type { VisitorInfo } from '../../../../packages/share-protocol/src/frame';

export const CONTEXT_HEADER = 'x-feega-context';

const CONTEXT_BYTES = 16;

export enum Standing {
  Host = 'host',
  Visitor = 'visitor',
  Unknown = 'unknown'
}

export type Known = { standing: Standing.Host } | { standing: Standing.Visitor; visitor: VisitorInfo } | { standing: Standing.Unknown };

const live = new Map<string, VisitorInfo>();

export function enroll(visitor: VisitorInfo): { header: string; leave: () => void } {
  const header = randomBytes(CONTEXT_BYTES).toString('hex');
  live.set(header, visitor);

  return { header, leave: () => void live.delete(header) };
}

export function standingOf(header: string | string[] | undefined): Known {
  if (header === undefined) {
    return { standing: Standing.Host };
  }

  const visitor = typeof header === 'string' ? live.get(header) : undefined;

  return visitor ? { standing: Standing.Visitor, visitor } : { standing: Standing.Unknown };
}
