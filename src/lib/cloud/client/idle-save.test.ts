import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { saveWhenIdle, type IdleHost } from './idle-save';

const hostWithout = () => {
  let hide = () => {};
  const host: IdleHost = { setTimeout: (run, ms) => globalThis.setTimeout(run, ms), onHide: (listener) => (hide = listener) };
  return { host, hide: () => hide() };
};

test('without requestIdleCallback the save runs within a second', () => {
  vi.useFakeTimers();
  const save = vi.fn(async () => {});
  saveWhenIdle(save, hostWithout().host);
  vi.advanceTimersByTime(1000);
  vi.useRealTimers();
  assert.equal(save.mock.calls.length, 1);
});

test('hiding the page flushes the pending save once', () => {
  vi.useFakeTimers();
  const save = vi.fn(async () => {});
  const { host, hide } = hostWithout();
  saveWhenIdle(save, { ...host, requestIdleCallback: () => 0 });
  hide();
  vi.advanceTimersByTime(60_000);
  vi.useRealTimers();
  assert.equal(save.mock.calls.length, 1);
});
