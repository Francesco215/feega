import { describe, expect, it } from 'vitest';
import { Action, Phase, backoffMs, elapsedOf, problemOf, viewOf, type Reply } from './sandbox-view';

const member = true;
const reply = (status: number, body: Record<string, unknown> = {}): Reply => ({ status, body });
const PROJECT = '0b7e2c1a-4d3f-4a8e-9c61-5f2d8a7b3e10';
const ERROR_ID = 'a1b2c3d4e5f60718';

describe('what a failed open shows', () => {
  it('sends a user without GitHub to connect it and come back here', () => {
    const view = problemOf(reply(401, { error: 'github_not_connected' }), PROJECT);

    expect(view).toMatchObject({ phase: Phase.Blocked, action: Action.ConnectGithub, message: 'Connect GitHub to open this project' });
    expect(view?.href).toBe(`/api/cloud/github?next=${encodeURIComponent(`/app/sandbox/${PROJECT}`)}`);
  });

  it.each([
    [403, 'view_only'],
    [404, 'project_not_found'],
    [400, 'invalid_project'],
    [400, 'project_has_no_repo']
  ])('sends %s %s back to the dashboard', (status, error) => {
    expect(problemOf(reply(status, { error }), PROJECT)).toMatchObject({ phase: Phase.Blocked, action: Action.Dashboard });
  });

  it('says why a refusal happened, with nothing to press', () => {
    const messages = new Set<string>();
    for (const why of ['not_allowed', 'killed', 'unconfigured', 'cap_daily', 'cap_monthly']) {
      const view = problemOf(reply(200, { outcome: 'refused', why }), PROJECT);

      expect(view).toMatchObject({ phase: Phase.Blocked, action: Action.None });
      expect(view?.message).not.toMatch(/something went wrong/i);
      messages.add(view?.message ?? '');
    }

    expect(messages.size).toBe(5);
  });

  it('keeps the old wording for a refusal it has no sentence for', () => {
    expect(problemOf(reply(200, { outcome: 'refused', why: 'not_ready' }), PROJECT)).toMatchObject({ message: 'Not available right now (not ready).', action: Action.None });
  });

  it('says the sandbox is not set up, without a retry', () => {
    expect(problemOf(reply(503, { error: 'sandbox_not_configured' }), PROJECT)).toMatchObject({ phase: Phase.Blocked, action: Action.None });
  });

  it('tells a 500 from the 401 and shows its error id', () => {
    const view = problemOf(reply(500, { message: 'Internal Error', errorId: ERROR_ID }), PROJECT);

    expect(view).toMatchObject({ phase: Phase.Failed, action: Action.Retry, message: 'Something went wrong', errorId: ERROR_ID });
    expect(view?.message).not.toEqual(problemOf(reply(401, { error: 'github_not_connected' }), PROJECT)?.message);
  });

  it('retries a network failure and a 5xx with no error id', () => {
    expect(problemOf(null, PROJECT)).toMatchObject({ action: Action.Retry, message: 'Something went wrong' });
    expect(problemOf(reply(502), PROJECT)).toMatchObject({ action: Action.Retry });
    expect(problemOf(reply(502), PROJECT)?.errorId).toBeUndefined();
  });

  it('ignores an error id that is not one', () => {
    expect(problemOf(reply(500, { errorId: '<script>' }), PROJECT)?.errorId).toBeUndefined();
  });

  it('shows nothing when the open worked', () => {
    expect(problemOf(reply(200, { outcome: 'started', sid: 's', state: 'installing' }), PROJECT)).toBeNull();
    expect(problemOf(reply(200, { outcome: 'busy', sid: null, state: 'creating' }), PROJECT)).toBeNull();
  });

  it('offers Wake or Retry only for a transient failure', () => {
    const permanent = [
      reply(401, { error: 'github_not_connected' }),
      reply(403, { error: 'view_only' }),
      reply(404, { error: 'project_not_found' }),
      reply(400, { error: 'project_has_no_repo' }),
      reply(503, { error: 'sandbox_not_configured' }),
      reply(418, { error: 'teapot' }),
      reply(200, { outcome: 'refused', why: 'cap_daily' }),
      reply(200, { outcome: 'refused', why: 'not_ready' }),
      reply(200, { outcome: 'refused', why: 'no_commit' })
    ];
    for (const one of permanent) {
      expect([Action.Retry, Action.Wake]).not.toContain(problemOf(one, PROJECT)?.action);
    }

    for (const one of [null, reply(500), reply(502), reply(504)]) {
      expect(problemOf(one, PROJECT)?.action).toBe(Action.Retry);
    }
  });
});

describe('what the page shows while opening', () => {
  it('names the stage the sandbox is in', () => {
    const messages = ['creating', 'installing', 'starting'].map((state) => viewOf({ state, warnInMs: null, member }).message);

    expect(new Set(messages).size).toBe(3);
  });

  it('shows progress while open is in flight even before any status', () => {
    expect(viewOf({ state: null, warnInMs: null, member, opening: true })).toMatchObject({ phase: Phase.Opening, action: Action.None });
    expect(viewOf({ state: 'stopped', warnInMs: null, member, opening: true })).toMatchObject({ phase: Phase.Opening });
  });

  it('writes the elapsed time', () => {
    expect(elapsedOf(0)).toBe('0 s');
    expect(elapsedOf(7_400)).toBe('7 s');
    expect(elapsedOf(65_000)).toBe('1 min 5 s');
  });
});

describe('the wait before a retry', () => {
  it('doubles from two seconds up to thirty', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(backoffMs)).toEqual([2_000, 4_000, 8_000, 16_000, 30_000, 30_000, 30_000]);
  });
});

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
});
