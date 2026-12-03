export enum TeamPlan {
  Solo = 'solo',
  Team = 'team',
  NeedsPayment = 'needs_payment'
}

export type PlanView = { plan: TeamPlan; editors: number; pastDue: boolean };
