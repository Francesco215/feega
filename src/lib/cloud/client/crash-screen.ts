import { Entry } from './crash-trail';

export enum CrashAction {
  Computer = 'computer',
  Live = 'live',
  Retry = 'retry'
}

export type CrashButton = { kind: CrashAction; label: string; url?: string };

export const CRASH_EVENT = 'feega-crash';

export type Explained = Exclude<Entry, Entry.Boot>;

const DOCS = 'https://docs.feega.app';

const COMPUTER: CrashButton = { kind: CrashAction.Computer, label: 'open on your computer', url: `${DOCS}/getting-started/quick-start/` };
const LIVE: CrashButton = { kind: CrashAction.Live, label: 'share a Live link', url: `${DOCS}/editing/collaborate-live/` };
const RETRY: CrashButton = { kind: CrashAction.Retry, label: 'try again' };

const TITLE = 'this browser ran out of memory';
const BODY = 'This project needs more memory than this browser gives it. Open it on your computer (npx feega or the desktop app) or share a Live link.';

const ACTIONS: Record<Explained, CrashButton[]> = {
  [Entry.Explain]: [COMPUTER, LIVE, RETRY],
  [Entry.ExplainFinal]: [COMPUTER, LIVE]
};

export const crashScreenOf = (entry: Explained) => ({ title: TITLE, body: BODY, actions: ACTIONS[entry] });
