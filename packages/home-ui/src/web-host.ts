import { GUTTER } from './chrome';
import type { HomeHost, NewProjectAsk } from './host';

export type Outcome = { ok: true } | { ok: false; reason: string };

export type WebHostDeps = {
  post: (route: 'open' | 'create', body: unknown) => Promise<unknown>;
  busy: (name: string) => void;
  failed: (name: string, reason: string) => void;
  reload: () => void;
};

const nameOf = (dir: string) => dir.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || dir;

const nothing = async () => undefined;

export function webHost({ post, busy, failed, reload }: WebHostDeps): HomeHost {
  const settle = async (name: string, route: 'open' | 'create', body: unknown) => {
    busy(name);
    const outcome = (await post(route, body)) as Outcome;
    if (outcome.ok) {
      reload();
      return;
    }

    failed(name, outcome.reason);
  };

  return {
    titlebarInset: GUTTER,
    open: (dir) => settle(nameOf(dir), 'open', { dir }),
    create: (ask: NewProjectAsk) => settle(ask.name, 'create', ask),
    pickFolder: nothing,
    pickParent: async () => null,
    openInBrowser: nothing,
    clone: nothing
  };
}
