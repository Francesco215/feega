import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CloudError, CloudFailure } from './cloud-api';
import { SyncSurface, type ProjectFacts } from '../../../packages/project-sync/src/sync';
import { deviceNameOf, factsOf, projectsSync, type ProjectsApi } from './projects-sync';

const FACTS: ProjectFacts = { name: 'shop', framework: 'next', repo: 'acme/shop', branch: 'main' };
const MINUTE = 60_000;

function setup(over: { api?: Partial<ProjectsApi>; signedIn?: boolean; facts?: ProjectFacts | null } = {}) {
  const calls: string[] = [];
  const presences: { id: string; surface: SyncSurface; device: string; edited: boolean }[] = [];
  const state = { signedIn: over.signedIn ?? true, facts: over.facts === undefined ? FACTS : over.facts };
  const api: ProjectsApi = {
    projectSeen: async (facts) => (calls.push(`seen:${facts.name}`), { id: 'p1' }),
    projectPresence: async (id, body) => (calls.push('presence'), void presences.push({ id, ...body })),
    ...over.api
  };
  const sync = projectsSync({ api, signedIn: async () => state.signedIn, facts: async () => state.facts, device: 'Ada MacBook' });

  return { sync, calls, presences, state };
}

const flush = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('projectsSync', () => {
  it('reports the project once and then beats every minute', async () => {
    const { sync, calls } = setup();

    sync.start();
    await flush();
    expect(calls).toEqual(['seen:shop', 'presence']);

    await vi.advanceTimersByTimeAsync(MINUTE);
    await vi.advanceTimersByTimeAsync(MINUTE);

    expect(calls).toEqual(['seen:shop', 'presence', 'presence', 'presence']);
    expect(sync.projectId()).toBe('p1');
  });

  it('reports the project again under the new team after a switch', async () => {
    const { sync, calls } = setup();
    sync.start();
    await flush();

    sync.reseen();
    await flush();

    expect(calls).toEqual(['seen:shop', 'presence', 'seen:shop', 'presence']);
  });

  it('sends the local surface with the device name', async () => {
    const { sync, presences } = setup();

    sync.start();
    await flush();

    expect(presences).toEqual([{ id: 'p1', surface: SyncSurface.Local, device: 'Ada MacBook', edited: false }]);
  });

  it('starts only once however many times it is called', async () => {
    const { sync, calls } = setup();

    sync.start();
    sync.start();
    await flush();

    expect(calls).toEqual(['seen:shop', 'presence']);
  });

  it('stops beating on stop', async () => {
    const { sync, calls } = setup();
    sync.start();
    await flush();

    sync.stop();
    await vi.advanceTimersByTimeAsync(5 * MINUTE);

    expect(calls).toEqual(['seen:shop', 'presence']);
  });

  it('flags the next beat as edited, once', async () => {
    const { sync, presences } = setup();
    sync.start();
    await flush();

    sync.edited();
    await vi.advanceTimersByTimeAsync(MINUTE);
    await vi.advanceTimersByTimeAsync(MINUTE);

    expect(presences.map((beat) => beat.edited)).toEqual([false, true, false]);
  });

  it('keeps the edited flag when the beat fails', async () => {
    let fail = true;
    const { sync, presences } = setup({
      api: {
        projectPresence: async (id, body) => {
          if (fail) {
            throw new Error('offline');
          }
          presences.push({ id, ...body });
        }
      }
    });
    sync.start();
    await flush();
    sync.edited();

    await vi.advanceTimersByTimeAsync(MINUTE);
    fail = false;
    await vi.advanceTimersByTimeAsync(MINUTE);

    expect(presences.map((beat) => beat.edited)).toEqual([true]);
  });

  it('does nothing and never calls the api while signed out', async () => {
    const { sync, calls } = setup({ signedIn: false });

    sync.start();
    await vi.advanceTimersByTimeAsync(3 * MINUTE);

    expect(calls).toEqual([]);
    expect(sync.projectId()).toBeNull();
  });

  it('starts reporting once the user signs in, without a restart', async () => {
    const { sync, calls, state } = setup({ signedIn: false });
    sync.start();
    await vi.advanceTimersByTimeAsync(MINUTE);

    state.signedIn = true;
    await vi.advanceTimersByTimeAsync(MINUTE);

    expect(calls).toEqual(['seen:shop', 'presence']);
  });

  it('forgets the project when the user signs out', async () => {
    const { sync, state, calls } = setup();
    sync.start();
    await flush();

    state.signedIn = false;
    await vi.advanceTimersByTimeAsync(MINUTE);

    expect(sync.projectId()).toBeNull();
    expect(calls).toEqual(['seen:shop', 'presence']);
  });

  it('swallows api failures and keeps beating', async () => {
    const { sync, calls } = setup({
      api: {
        projectSeen: async () => {
          throw new CloudError(CloudFailure.Http, 'boom', 500);
        }
      }
    });

    sync.start();
    await vi.advanceTimersByTimeAsync(2 * MINUTE);

    expect(calls).toEqual([]);
    expect(sync.projectId()).toBeNull();
  });

  it('does not report before the project is known', async () => {
    const { sync, calls } = setup({ facts: null });

    sync.start();
    await flush();

    expect(calls).toEqual([]);
  });

  it('reports the project again when the server no longer knows its id', async () => {
    let missing = true;
    const { sync, calls } = setup({
      api: {
        projectPresence: async () => {
          if (missing) {
            missing = false;
            throw new CloudError(CloudFailure.Http, 'gone', 404);
          }
        }
      }
    });
    sync.start();
    await flush();
    expect(sync.projectId()).toBeNull();

    await vi.advanceTimersByTimeAsync(MINUTE);

    expect(calls.filter((call) => call.startsWith('seen'))).toHaveLength(2);
    expect(sync.projectId()).toBe('p1');
  });

  it('is a no-op without an api', async () => {
    const sync = projectsSync({ api: undefined, signedIn: async () => true, facts: async () => FACTS, device: 'Mac' });

    sync.start();
    await vi.advanceTimersByTimeAsync(2 * MINUTE);

    expect(sync.projectId()).toBeNull();
  });
});

describe('deviceNameOf', () => {
  it.each([
    ['Andreas-MacBook-Pro.local', 'Andreas MacBook Pro'],
    ['DESKTOP-4F2K', 'DESKTOP 4F2K'],
    ['build_box.local', 'build box'],
    ['', 'Computer']
  ])('turns %j into %j', (hostname, expected) => {
    expect(deviceNameOf(hostname)).toBe(expected);
  });
});

describe('factsOf', () => {
  const git = (remote: string, branch = 'main') => async (args: string[]) => {
    if (args[0] === 'remote') {
      if (!remote) {
        throw new Error('no remote');
      }
      return `${remote}\n`;
    }
    return `${branch}\n`;
  };

  it.each([
    ['https://github.com/Acme/shop.git', 'Acme/shop'],
    ['git@github.com:acme/shop.git', 'acme/shop'],
    ['https://gitlab.com/acme/shop.git', null],
    ['', null]
  ])('maps the remote %j to repo %j', async (remote, repo) => {
    const facts = await factsOf(git(remote), '/Users/ada/code/shop', 'next');

    expect(facts).toEqual({ name: 'shop', framework: 'next', repo, branch: 'main' });
  });

  it('never carries the local path', async () => {
    const facts = await factsOf(git('https://github.com/acme/shop.git'), '/Users/ada/code/shop', 'next');

    expect(JSON.stringify(facts)).not.toContain('/Users');
  });

  it('leaves branch null outside a git repo', async () => {
    const facts = await factsOf(async () => {
      throw new Error('not a repo');
    }, '/tmp/x', null);

    expect(facts).toEqual({ name: 'x', framework: null, repo: null, branch: null });
  });
});
