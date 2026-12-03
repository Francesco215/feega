import { describe, expect, it } from 'vitest';
import type { AcceptOutcome } from '$lib/server/tenancy/bootstrap';
import { INVITE_ERROR_TEXT, inviteErrorOf, type InviteError } from './invite-errors';

type Failure = Exclude<AcceptOutcome['outcome'], 'accepted'>;
const everyFailureHasText: Record<Failure, string> = INVITE_ERROR_TEXT;
const everyTextIsAFailure: InviteError extends Failure ? true : never = true;

describe('invite errors', () => {
  it('has a message for every way an invite can fail', () => {
    expect(Object.keys(everyFailureHasText).sort()).toEqual(['expired', 'invalid', 'used', 'wrong_email']);
    expect(everyTextIsAFailure).toBe(true);
  });

  it.each([
    ['expired', /expired/i],
    ['used', /already used/i],
    ['invalid', /revoked/i],
    ['wrong_email', /different email/i]
  ])('explains %s in words', (code, words) => {
    expect(INVITE_ERROR_TEXT[code as InviteError]).toMatch(words);
  });

  it('reads a known code from the url and ignores anything else', () => {
    expect(inviteErrorOf('expired')).toBe('expired');
    expect(inviteErrorOf('<script>')).toBeNull();
    expect(inviteErrorOf(null)).toBeNull();
  });
});
