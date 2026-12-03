import { causeOf } from './boot-error';
import type { Outcome } from './boot-repair';

export enum Temperature {
  Cold = 'cold',
  Warm = 'warm'
}

type Memory = Pick<Storage, 'getItem' | 'setItem'>;

type Facts = { stage: string; attempt: number; outcome: Outcome; error: unknown; repo: string; engine: string; assetVersion: string; temperature: Temperature };

export const browserMemory = (): Memory => ({ getItem: (key) => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) });

const OPENED_KEY = 'feega-cloud-opened';
const OPENED = '1';

export function bootReportOf({ error, ...facts }: Facts) {
  const { name, message, frames, status } = causeOf(error);

  return { ...facts, message, name, frames, ...(status === undefined ? {} : { status }) };
}

export function temperatureOf(memory: Memory): Temperature {
  try {
    return memory.getItem(OPENED_KEY) === OPENED ? Temperature.Warm : Temperature.Cold;
  } catch {
    return Temperature.Cold;
  }
}

export function markOpened(memory: Memory): void {
  try {
    memory.setItem(OPENED_KEY, OPENED);
  } catch {
    return;
  }
}
