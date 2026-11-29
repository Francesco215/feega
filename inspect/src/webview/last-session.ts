import { Scheme } from './focus';
import { LeftTab } from './tabs';

export type OpenComponent = { name: string; file: string };

export type LastSession = { leftTab: LeftTab; scheme: Scheme | null; theme: string | null; component: OpenComponent | null };

const isOneOf = <T extends string>(values: Record<string, T>) => (value: unknown): value is T => Object.values<unknown>(values).includes(value);

const isComponent = (value: unknown): value is OpenComponent => typeof (value as OpenComponent)?.name === 'string' && typeof (value as OpenComponent)?.file === 'string';

const RESTORED: { [K in keyof LastSession]: { valid: (value: unknown) => boolean; fresh: LastSession[K] } } = {
  leftTab: { valid: isOneOf(LeftTab), fresh: LeftTab.Layers },
  scheme: { valid: isOneOf(Scheme), fresh: null },
  theme: { valid: (value) => typeof value === 'string', fresh: null },
  component: { valid: isComponent, fresh: null }
};

export function lastSessionOf(raw: unknown): LastSession {
  const saved = (raw ?? {}) as Record<string, unknown>;
  const fields = Object.entries(RESTORED).map(([key, row]) => [key, row.valid(saved[key]) ? saved[key] : row.fresh]);
  return Object.fromEntries(fields) as LastSession;
}
