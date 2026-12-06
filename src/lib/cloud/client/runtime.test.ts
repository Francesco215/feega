import { describe, expect, it } from 'vitest';
import { Runtime, runtimeOf } from './runtime';

const base = { existingSid: null, sandboxAllowed: true, phone: false, forced: false };

describe('which runtime opens a project', () => {
  it('joins a session that already exists, before anything else', () => {
    expect(runtimeOf({ ...base, existingSid: 'abc', phone: true })).toEqual({ runtime: Runtime.Join, sid: 'abc' });
  });

  it('takes the browser VM when the sandbox is not allowed for the org, whatever the device', () => {
    expect(runtimeOf({ ...base, sandboxAllowed: false, phone: true, forced: true })).toEqual({ runtime: Runtime.BrowserVm });
  });

  it('takes the browser VM on a desktop, since it costs nothing', () => {
    expect(runtimeOf(base)).toEqual({ runtime: Runtime.BrowserVm });
  });

  it('falls to the sandbox last: on a phone, or when asked for', () => {
    expect(runtimeOf({ ...base, phone: true })).toEqual({ runtime: Runtime.Sandbox });
    expect(runtimeOf({ ...base, forced: true })).toEqual({ runtime: Runtime.Sandbox });
  });
});
