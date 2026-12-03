import { describe, expect, it } from 'vitest';
import { causeLine, causeOf, Refusal } from './boot-error';

const CHROME_STACK = 'Error: failed to load config from /app/vite.config.ts\n    at load (http://x/a.js:1:2)\n    at run (http://x/b.js:3:4)\n    at main (http://x/c.js:5:6)\n    at deep (http://x/d.js:7:8)';
const SAFARI_STACK = 'fetched@http://x/app.ts:115:20\nasync repoAt@http://x/app.ts:121:33\nasync open@http://x/app.ts:257:58\nasync deep@http://x/app.ts:300:1';

function thrown(message: string, stack: string) {
  return Object.assign(new Error(message), { stack });
}

describe('the cause of a boot failure', () => {
  it('is the message, with the stack frames kept apart from it, on Chrome', () => {
    const cause = causeOf(thrown('failed to load config from /app/vite.config.ts', CHROME_STACK));

    expect(cause.message).toBe('failed to load config from /app/vite.config.ts');
    expect(cause.frames[0]).toBe('at load (http://x/a.js:1:2)');
    expect(cause.frames).toHaveLength(3);
  });

  it('is still the message on Safari, whose stack has no message line', () => {
    const cause = causeOf(thrown('Load failed', SAFARI_STACK));

    expect(cause.message).toBe('Load failed');
    expect(cause.frames[0]).toBe('fetched@http://x/app.ts:115:20');
    expect(cause.frames).toHaveLength(3);
  });

  it('keeps every line of a multi-line message out of the frames', () => {
    const cause = causeOf(thrown('first\nsecond', 'Error: first\nsecond\n    at a (http://x/a.js:1:1)'));

    expect(cause.message).toBe('first\nsecond');
    expect(cause.frames).toEqual(['at a (http://x/a.js:1:1)']);
  });

  it('turns a thrown string into a message without frames', () => {
    expect(causeOf('boom')).toEqual({ name: 'Error', message: 'boom', frames: [] });
  });

  it('turns an error without a message into its name', () => {
    expect(causeOf(new DOMException('', 'NotFoundError')).message).toBe('NotFoundError');
  });

  it('turns an object into a readable message', () => {
    expect(causeOf({ reason: 'no' }).message).toBe('{"reason":"no"}');
  });

  it('is written on one line, name first, for the error screen', () => {
    expect(causeLine(causeOf(thrown('Load failed', SAFARI_STACK)))).toBe('Error: Load failed');
  });

  it('carries the HTTP status of a refusal', () => {
    const cause = causeOf(new Refusal(403, 'no access'));

    expect(cause.message).toBe('no access');
    expect(cause.status).toBe(403);
  });
});
