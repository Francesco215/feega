import { describe, expect, it } from 'vitest';
import { ServerState, ToView } from '../messages';
import { Step } from './restart-watch';
import { refusedReason, shownFor } from './server-watch';

describe('refusedReason', () => {
  it('shows the last lines the dev server printed under why it stopped', () => {
    expect(refusedReason('the dev server exited (0)', 'failed to load config from /app/vite.config.js\nError: boom')).toBe('the dev server exited (0)\nfailed to load config from /app/vite.config.js\nError: boom');
  });

  it('shows the output without terminal colours', () => {
    expect(refusedReason('the dev server exited (0)', '\x1b[31mfailed to load config\x1b[39m')).toBe('the dev server exited (0)\nfailed to load config');
  });

  it('is only why it stopped when it printed nothing', () => {
    expect(refusedReason('the dev server exited (0)', '')).toBe('the dev server exited (0)');
  });
});

describe('shownFor', () => {
  it('a restart shows the restarting state', () => {
    expect(shownFor(Step.Restarting, undefined, '')).toEqual([{ kind: ToView.Server, state: ServerState.Restarting, reason: undefined, info: undefined }]);
  });

  it('the end of a restart reloads the page', () => {
    expect(shownFor(Step.Reload, undefined, '').at(-1)).toEqual({ kind: ToView.Reload });
  });

  it('nothing happening shows nothing', () => {
    expect(shownFor(Step.None, undefined, '')).toEqual([]);
  });

  it('giving up shows the server as stopped with the last error', () => {
    expect(shownFor(Step.GiveUp, undefined, 'boom')[0]).toMatchObject({ state: ServerState.Stopped, reason: 'boom' });
  });
});
