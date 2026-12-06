import { DAY_WINDOW_MS, HOUR_MS } from './limits';

export enum Denial {
  EmailUnconfirmed = 'email_unconfirmed',
  AccountTooNew = 'account_too_new',
  Paused = 'paused_review',
  LimitConcurrent = 'limit_concurrent',
  LimitDaily = 'limit_daily'
}

export const ELIGIBILITY = { minAccountAgeMs: 24 * HOUR_MS } as const;

export type Allowance = { concurrentPerUser: number; concurrentPerOrg: number; dailyHoursPerUser: number; skipsAccountAge: boolean };

export type Account = { emailConfirmed: boolean; createdAtMs: number };

export type LiveSandbox = { createdBy: string; orgId: string };

export type Span = { startedAtMs: number; stoppedAtMs: number | null };

export type Facts = { account: Account; allowance: Allowance; userId: string; orgId: string; live: LiveSandbox[]; sessions: Span[]; paused: boolean; nowMs: number };

export type Gate = { open: true } | { open: false; why: Denial; retryAtMs: number | null };

const insideDay = (span: Span, nowMs: number) => Math.max(0, (span.stoppedAtMs ?? nowMs) - Math.max(span.startedAtMs, nowMs - DAY_WINDOW_MS));

const usedMs = (sessions: Span[], nowMs: number) => sessions.reduce((sum, span) => sum + insideDay(span, nowMs), 0);

const liveOf = ({ live, userId, orgId }: Facts) => ({ user: live.filter((one) => one.createdBy === userId).length, org: live.filter((one) => one.orgId === orgId).length });

function freesAt({ sessions, allowance, nowMs }: Facts): number | null {
  const limitMs = allowance.dailyHoursPerUser * HOUR_MS;
  let used = usedMs(sessions, nowMs);

  for (const span of [...sessions].sort((a, b) => a.startedAtMs - b.startedAtMs)) {
    used -= insideDay(span, nowMs);
    if (used < limitMs) {
      return span.startedAtMs + DAY_WINDOW_MS;
    }
  }

  return null;
}

const RULES: { why: Denial; breaks: (facts: Facts) => boolean; retryAtMs: (facts: Facts) => number | null }[] = [
  { why: Denial.EmailUnconfirmed, breaks: ({ account }) => !account.emailConfirmed, retryAtMs: () => null },
  {
    why: Denial.AccountTooNew,
    breaks: ({ account, allowance, nowMs }) => !allowance.skipsAccountAge && nowMs - account.createdAtMs < ELIGIBILITY.minAccountAgeMs,
    retryAtMs: ({ account }) => account.createdAtMs + ELIGIBILITY.minAccountAgeMs
  },
  { why: Denial.Paused, breaks: ({ paused }) => paused, retryAtMs: () => null },
  {
    why: Denial.LimitConcurrent,
    breaks: (facts) => liveOf(facts).user >= facts.allowance.concurrentPerUser || liveOf(facts).org >= facts.allowance.concurrentPerOrg,
    retryAtMs: () => null
  },
  { why: Denial.LimitDaily, breaks: ({ sessions, allowance, nowMs }) => usedMs(sessions, nowMs) >= allowance.dailyHoursPerUser * HOUR_MS, retryAtMs: freesAt }
];

export function gateOf(facts: Facts): Gate {
  const rule = RULES.find((one) => one.breaks(facts));

  return rule ? { open: false, why: rule.why, retryAtMs: rule.retryAtMs(facts) } : { open: true };
}
