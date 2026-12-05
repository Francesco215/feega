export type FunnelRaw = { step: string; installs: number };
export type FailureRaw = { event: string; reason: string; installs: number; events: number };

export type FunnelRow = { id: string; label: string; installs: number; stepRate: number | null; dropOff: number | null; ofFirst: number };
export type FailureRow = { label: string; reason: string; installs: number; events: number };

export const FUNNEL_STEPS = [
  { id: 'installed', label: 'Installed' },
  { id: 'project_detected', label: 'Project detected' },
  { id: 'editor_opened', label: 'Editor opened' },
  { id: 'element_selected', label: 'Element selected' },
  { id: 'first_edit', label: 'First edit written' }
] as const;

export const FAILURE_EVENTS: Record<string, string> = {
  no_project: 'No project found',
  framework_unsupported: 'Framework unsupported',
  dev_server_failed: 'Dev server failed',
  setup_failed: 'Setup failed'
};

const PERCENT = 100;
const TOP_FAILURES = 5;

const percent = (count: number, total: number) => (total === 0 ? 0 : Math.round((count / total) * PERCENT));

export function funnelRows(raw: FunnelRaw[]): FunnelRow[] {
  const counts = new Map(raw.map((row) => [row.step, row.installs]));
  const first = counts.get(FUNNEL_STEPS[0].id) ?? 0;

  return FUNNEL_STEPS.map((step, index) => {
    const installs = counts.get(step.id) ?? 0;
    const before = index === 0 ? null : (counts.get(FUNNEL_STEPS[index - 1].id) ?? 0);

    return {
      id: step.id,
      label: step.label,
      installs,
      stepRate: before === null ? null : percent(installs, before),
      dropOff: before === null ? null : Math.max(before - installs, 0),
      ofFirst: percent(installs, first)
    };
  });
}

export const failureRows = (raw: FailureRaw[]): FailureRow[] =>
  [...raw]
    .sort((a, b) => b.installs - a.installs || b.events - a.events || a.reason.localeCompare(b.reason))
    .slice(0, TOP_FAILURES)
    .map((row) => ({ label: FAILURE_EVENTS[row.event] ?? row.event, reason: row.reason, installs: row.installs, events: row.events }));
