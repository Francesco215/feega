import { describe, expect, it } from 'vitest';
import { Action, Phase, viewOf } from './sandbox-view';

const member = true;

describe('what the sandbox page shows', () => {
  it('shows progress while the sandbox is being made or woken', () => {
    for (const state of ['creating', 'installing', 'starting']) {
      expect(viewOf({ state, warnInMs: null, member })).toMatchObject({ phase: Phase.Opening, action: Action.None });
    }
  });

  it('shows ready with the editor link when it runs', () => {
    expect(viewOf({ state: 'running', warnInMs: null, member })).toMatchObject({ phase: Phase.Ready, action: Action.OpenEditor });
  });

  it('shows the warning with Stay in the last minute', () => {
    const view = viewOf({ state: 'running', warnInMs: 42_000, member });

    expect(view).toMatchObject({ phase: Phase.Warning, action: Action.Stay });
    expect(view.message).toContain('42');
  });

  it('shows asleep with Wake to a member', () => {
    expect(viewOf({ state: 'stopped', warnInMs: null, member })).toMatchObject({ phase: Phase.Asleep, action: Action.Wake });
  });

  it('shows a guest only that the host is offline, with nothing to press, in the warning too', () => {
    expect(viewOf({ state: 'stopped', warnInMs: null, member: false })).toEqual({ phase: Phase.Asleep, message: 'Host offline. Read only.', action: Action.None });
    expect(viewOf({ state: 'running', warnInMs: 30_000, member: false }).action).toBe(Action.None);
  });

  it('offers a retry when it failed, and a wake when nothing exists yet', () => {
    expect(viewOf({ state: 'failed', warnInMs: null, member })).toMatchObject({ phase: Phase.Failed, action: Action.Retry });
    expect(viewOf({ state: null, warnInMs: null, member })).toMatchObject({ phase: Phase.Asleep, action: Action.Wake });
  });

  it('tells a failed boot apart by its stage and reason', () => {
    const failure = { stage: 'start', reason: 'feega: This looks like an API (express).' };

    expect(viewOf({ state: 'failed', warnInMs: null, member, failure }).message).toBe('The project did not start. feega: This looks like an API (express).');
  });

  it('says the project is live but its app is down, with the reason', () => {
    const app = { state: 'down' as const, reason: 'feega: No dev script in package.json (scripts: build).' };

    expect(viewOf({ state: 'running', warnInMs: null, member, app })).toMatchObject({ phase: Phase.Ready, action: Action.OpenEditor, message: 'Your project is live. The app is not running. feega: No dev script in package.json (scripts: build).' });
  });
});
