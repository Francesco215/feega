import { describe, expect, it, vi } from 'vitest';

vi.mock('$env/dynamic/private', () => ({ env: {} }));
vi.mock('$lib/server/stripe', () => ({ cloudSeatCount: async () => 0 }));

import { PlanState, SANDBOX_ALLOWANCE } from './plan';

describe('the sandbox allowance of each plan', () => {
  it('names an allowance for every plan state', () => {
    expect(Object.keys(SANDBOX_ALLOWANCE).sort()).toEqual(Object.values(PlanState).sort());
  });

  it('gives a free org 1 sandbox per user, 2 per org and 4 hours a day, after the account is a day old', () => {
    expect(SANDBOX_ALLOWANCE[PlanState.SoloFree]).toEqual({ concurrentPerUser: 1, concurrentPerOrg: 2, dailyHoursPerUser: 4, skipsAccountAge: false });
    expect(SANDBOX_ALLOWANCE[PlanState.TeamUnpaid]).toEqual(SANDBOX_ALLOWANCE[PlanState.SoloFree]);
  });

  it('gives a paid Cloud plan more, and no wait for a new account', () => {
    const paid = SANDBOX_ALLOWANCE[PlanState.TeamPaid];
    const free = SANDBOX_ALLOWANCE[PlanState.SoloFree];

    expect(paid.skipsAccountAge).toBe(true);
    expect(paid.dailyHoursPerUser).toBeGreaterThan(free.dailyHoursPerUser);
    expect(paid.concurrentPerUser).toBeGreaterThan(free.concurrentPerUser);
    expect(paid.concurrentPerOrg).toBeGreaterThan(free.concurrentPerOrg);
  });
});
