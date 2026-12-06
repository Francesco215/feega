import { describe, expect, it } from 'vitest';
import { Denial, ELIGIBILITY, gateOf, type Facts } from './abuse';

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 6, 12, 0, 0);
const FREE = { concurrentPerUser: 1, concurrentPerOrg: 2, dailyHoursPerUser: 4, skipsAccountAge: false };
const PAID = { concurrentPerUser: 2, concurrentPerOrg: 5, dailyHoursPerUser: 12, skipsAccountAge: true };

const facts = (over: Partial<Facts> = {}): Facts => ({
  account: { emailConfirmed: true, createdAtMs: NOW - 48 * HOUR },
  allowance: FREE,
  userId: 'ada',
  orgId: 'org',
  live: [],
  sessions: [],
  paused: false,
  nowMs: NOW,
  ...over
});

describe('the gate before a sandbox opens', () => {
  it('opens for a confirmed account older than the minimum age', () => {
    expect(gateOf(facts())).toEqual({ open: true });
  });

  it('refuses an unconfirmed email with no retry time', () => {
    expect(gateOf(facts({ account: { emailConfirmed: false, createdAtMs: NOW - 48 * HOUR } }))).toEqual({ open: false, why: Denial.EmailUnconfirmed, retryAtMs: null });
  });

  it('refuses a new free account until it is old enough', () => {
    const createdAtMs = NOW - 2 * HOUR;

    expect(gateOf(facts({ account: { emailConfirmed: true, createdAtMs } }))).toEqual({ open: false, why: Denial.AccountTooNew, retryAtMs: createdAtMs + ELIGIBILITY.minAccountAgeMs });
  });

  it('opens a new account right away on a paid plan', () => {
    expect(gateOf(facts({ allowance: PAID, account: { emailConfirmed: true, createdAtMs: NOW - HOUR } }))).toEqual({ open: true });
  });

  it('refuses a paused user or org', () => {
    expect(gateOf(facts({ paused: true }))).toEqual({ open: false, why: Denial.Paused, retryAtMs: null });
  });

  it('refuses a second live sandbox of the same user', () => {
    expect(gateOf(facts({ live: [{ createdBy: 'ada', orgId: 'org' }] }))).toMatchObject({ open: false, why: Denial.LimitConcurrent });
  });

  it('refuses a third live sandbox in the org', () => {
    const live = [
      { createdBy: 'bob', orgId: 'org' },
      { createdBy: 'eve', orgId: 'org' }
    ];

    expect(gateOf(facts({ live }))).toMatchObject({ open: false, why: Denial.LimitConcurrent });
  });

  it('ignores live sandboxes of other users and orgs', () => {
    expect(
      gateOf(
        facts({
          live: [
            { createdBy: 'bob', orgId: 'org' },
            { createdBy: 'eve', orgId: 'other' }
          ]
        })
      )
    ).toEqual({ open: true });
  });

  it('allows more concurrent sandboxes on a paid plan', () => {
    expect(gateOf(facts({ allowance: PAID, live: [{ createdBy: 'ada', orgId: 'org' }] }))).toEqual({ open: true });
  });

  it('refuses when the hours of the last day reach the allowance, and says when it frees up', () => {
    const sessions = [
      { startedAtMs: NOW - 20 * HOUR, stoppedAtMs: NOW - 17 * HOUR },
      { startedAtMs: NOW - 5 * HOUR, stoppedAtMs: NOW - 4 * HOUR }
    ];

    expect(gateOf(facts({ sessions }))).toEqual({ open: false, why: Denial.LimitDaily, retryAtMs: NOW - 20 * HOUR + 24 * HOUR });
  });

  it('counts a session still running up to now', () => {
    expect(gateOf(facts({ sessions: [{ startedAtMs: NOW - 5 * HOUR, stoppedAtMs: null }] }))).toMatchObject({ open: false, why: Denial.LimitDaily });
  });

  it('counts only the part of a session inside the last day', () => {
    const sessions = [{ startedAtMs: NOW - 25 * HOUR, stoppedAtMs: NOW - 22 * HOUR }];

    expect(gateOf(facts({ sessions }))).toEqual({ open: true });
  });

  it('opens when the day total is just under the allowance', () => {
    expect(gateOf(facts({ sessions: [{ startedAtMs: NOW - 10 * HOUR, stoppedAtMs: NOW - 6.5 * HOUR }] }))).toEqual({ open: true });
  });

  it('names the first rule that fails: eligibility before pause before limits', () => {
    const live = [{ createdBy: 'ada', orgId: 'org' }];

    expect(gateOf(facts({ paused: true, live, account: { emailConfirmed: false, createdAtMs: NOW } }))).toMatchObject({ why: Denial.EmailUnconfirmed });
    expect(gateOf(facts({ paused: true, live }))).toMatchObject({ why: Denial.Paused });
  });
});
