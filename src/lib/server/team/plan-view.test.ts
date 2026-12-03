import { describe, expect, it } from 'vitest';
import { PlanState } from '$lib/server/cloud/plan';
import { TeamPlan } from '$lib/team/plan';
import { planViewOf } from './plan-view';

describe('the team page plan', () => {
  it.each([
    [PlanState.SoloFree, TeamPlan.Solo],
    [PlanState.TeamUnpaid, TeamPlan.NeedsPayment],
    [PlanState.TeamPaid, TeamPlan.Team],
    [PlanState.Bypass, TeamPlan.Team]
  ])('shows %s as %s', (state, plan) => {
    expect(planViewOf({ state, editors: 2, seats: 2 }, false)).toEqual({ plan, editors: 2, pastDue: false });
  });

  it('carries the past due flag', () => {
    expect(planViewOf({ state: PlanState.TeamPaid, editors: 2, seats: 2 }, true).pastDue).toBe(true);
  });
});
