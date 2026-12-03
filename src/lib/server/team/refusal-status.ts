import { TeamRefusal } from '$lib/server/team/team';

const HTTP_BAD_REQUEST = 400;
const HTTP_PAYMENT_REQUIRED = 402;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;

export const REFUSAL_STATUS: Record<TeamRefusal, number> = {
  [TeamRefusal.NotMember]: HTTP_NOT_FOUND,
  [TeamRefusal.Forbidden]: HTTP_FORBIDDEN,
  [TeamRefusal.InvalidEmail]: HTTP_BAD_REQUEST,
  [TeamRefusal.InvalidRole]: HTTP_BAD_REQUEST,
  [TeamRefusal.AlreadyInvited]: HTTP_CONFLICT,
  [TeamRefusal.AlreadyMember]: HTTP_CONFLICT,
  [TeamRefusal.NotFound]: HTTP_NOT_FOUND,
  [TeamRefusal.OwnerProtected]: HTTP_FORBIDDEN,
  [TeamRefusal.Self]: HTTP_BAD_REQUEST,
  [TeamRefusal.SeatLimit]: HTTP_PAYMENT_REQUIRED,
  [TeamRefusal.BillingOnly]: HTTP_FORBIDDEN,
  [TeamRefusal.InvalidName]: HTTP_BAD_REQUEST
};
