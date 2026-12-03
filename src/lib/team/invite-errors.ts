export const INVITE_ERROR_TEXT = {
  invalid: 'This invite link is no longer valid. It may have been revoked. Ask the team for a new one.',
  expired: 'This invite expired. Ask the team to send a new one.',
  used: 'This invite was already used by another account. Ask the team for a new one.',
  wrong_email: 'This invite was sent to a different email. Sign in with the invited address.'
} as const;

export type InviteError = keyof typeof INVITE_ERROR_TEXT;

export function inviteErrorOf(code: string | null): InviteError | null {
  return (Object.keys(INVITE_ERROR_TEXT) as InviteError[]).find((known) => known === code) ?? null;
}
