import { describe, expect, it } from 'vitest';
import { failureRows, funnelRows, FUNNEL_STEPS } from './activation-funnel';

const raw = (counts: number[]) => FUNNEL_STEPS.map((step, index) => ({ step: step.id, installs: counts[index] }));

describe('funnelRows', () => {
  it('lists the five steps in order', () => {
    expect(FUNNEL_STEPS.map((step) => step.id)).toEqual(['installed', 'project_detected', 'editor_opened', 'element_selected', 'first_edit']);
  });

  it('gives the share of the previous step and of the first', () => {
    const rows = funnelRows(raw([200, 100, 80, 40, 10]));

    expect(rows.map((row) => row.stepRate)).toEqual([null, 50, 80, 50, 25]);
    expect(rows.map((row) => row.ofFirst)).toEqual([100, 50, 40, 20, 5]);
  });

  it('counts who dropped off between steps', () => {
    const rows = funnelRows(raw([200, 100, 80, 40, 10]));

    expect(rows.map((row) => row.dropOff)).toEqual([null, 100, 20, 40, 30]);
  });

  it('reads zero when the previous step is empty', () => {
    const rows = funnelRows(raw([0, 0, 0, 0, 0]));

    expect(rows.map((row) => row.stepRate)).toEqual([null, 0, 0, 0, 0]);
    expect(rows.map((row) => row.ofFirst)).toEqual([0, 0, 0, 0, 0]);
  });

  it('fills a missing step with zero', () => {
    expect(funnelRows([{ step: 'installed', installs: 5 }]).map((row) => row.installs)).toEqual([5, 0, 0, 0, 0]);
  });

  it('names every step for people', () => {
    expect(funnelRows(raw([1, 1, 1, 1, 1])).map((row) => row.label)).toEqual(['Installed', 'Project detected', 'Editor opened', 'Element selected', 'First edit written']);
  });
});

describe('failureRows', () => {
  it('ranks the reasons by installs, then events, and labels them', () => {
    const rows = failureRows([
      { event: 'dev_server_failed', reason: 'port_in_use', installs: 4, events: 9 },
      { event: 'no_project', reason: 'no_package', installs: 12, events: 12 },
      { event: 'framework_unsupported', reason: 'unknown', installs: 4, events: 5 }
    ]);

    expect(rows.map((row) => [row.label, row.reason, row.installs])).toEqual([
      ['No project found', 'no_package', 12],
      ['Dev server failed', 'port_in_use', 4],
      ['Framework unsupported', 'unknown', 4]
    ]);
  });

  it('keeps the top five', () => {
    const many = Array.from({ length: 8 }, (_, index) => ({ event: 'setup_failed', reason: `r${index}`, installs: index, events: index }));

    expect(failureRows(many)).toHaveLength(5);
  });

  it('falls back to the event name for an event outside the table', () => {
    expect(failureRows([{ event: 'weird', reason: 'x', installs: 1, events: 1 }])[0].label).toBe('weird');
  });
});
