import type { UsageRow } from '$lib/admin/usage-row';

export type Surrounding = { before: UsageRow[]; at: UsageRow; after: UsageRow[] };

export type UsageRowSource = {
  since: (from: string) => Promise<UsageRow[]>;
  errorsSince: (from: string) => Promise<UsageRow[]>;
  around: (eventId: string) => Promise<Surrounding | null>;
};

type Exclusion = (row: UsageRow) => boolean;

const EXCLUSIONS: readonly Exclusion[] = [(row) => row.ci === true];

export const included = (rows: UsageRow[]) => rows.filter((row) => !EXCLUSIONS.some((excluded) => excluded(row)));
