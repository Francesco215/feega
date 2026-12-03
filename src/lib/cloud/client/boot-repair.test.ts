import { describe, expect, it, vi } from 'vitest';
import { Refusal } from './boot-error';
import { bootWithRepair, Outcome, repairVerdict, Verdict, type Report } from './boot-repair';

function harness(attempts: Array<'ok' | Error>, wipe: () => Promise<void> = async () => undefined) {
  const calls: string[] = [];
  const reports: Report[] = [];
  const failures: unknown[] = [];
  let n = 0;
  const steps = {
    attempt: async () => {
      calls.push('attempt');
      const next = attempts[n++];
      if (next !== 'ok') {
        throw next;
      }
    },
    repairing: () => calls.push('repairing'),
    wipe: async () => {
      calls.push('wipe');
      await wipe();
    },
    report: (report: Report) => reports.push(report),
    failed: (cause: unknown) => failures.push(cause)
  };

  return { steps, calls, reports, failures };
}

describe('the repair policy', () => {
  it('repairs a first failure of any ordinary error', () => {
    expect(repairVerdict(new Error('failed to load config'), 1)).toBe(Verdict.Repair);
    expect(repairVerdict('a string', 1)).toBe(Verdict.Repair);
  });

  it('never repairs a second failure', () => {
    expect(repairVerdict(new Error('again'), 2)).toBe(Verdict.Surface);
  });

  it('leaves a refusal the user can answer to the sign-in and access screens', () => {
    expect(repairVerdict(new Refusal(401, 'sign in'), 1)).toBe(Verdict.Surface);
    expect(repairVerdict(new Refusal(403, 'no access'), 1)).toBe(Verdict.Surface);
    expect(repairVerdict(new Refusal(404, 'not found'), 1)).toBe(Verdict.Surface);
  });

  it('repairs a server that failed', () => {
    expect(repairVerdict(new Refusal(503, 'GitHub is not responding'), 1)).toBe(Verdict.Repair);
    expect(repairVerdict(new Refusal(502, 'bad gateway'), 1)).toBe(Verdict.Repair);
  });
});

describe('a boot that repairs itself once', () => {
  it('touches nothing when the first attempt works', async () => {
    const { steps, calls, reports } = harness(['ok']);

    await bootWithRepair(steps);

    expect(calls).toEqual(['attempt']);
    expect(reports).toEqual([]);
  });

  it('wipes, shows the repair and retries when the first attempt fails', async () => {
    const { steps, calls, reports, failures } = harness([new Error('boom'), 'ok']);

    await bootWithRepair(steps);

    expect(calls).toEqual(['attempt', 'repairing', 'wipe', 'attempt']);
    expect(failures).toEqual([]);
    expect(reports).toEqual([{ attempt: 1, outcome: Outcome.Repairing, error: expect.any(Error) }]);
  });

  it('shows the error only when the retry fails too, and reports both', async () => {
    const first = new Error('first');
    const second = new Error('second');
    const { steps, calls, reports, failures } = harness([first, second]);

    await bootWithRepair(steps);

    expect(calls).toEqual(['attempt', 'repairing', 'wipe', 'attempt']);
    expect(failures).toEqual([second]);
    expect(reports).toEqual([
      { attempt: 1, outcome: Outcome.Repairing, error: first },
      { attempt: 2, outcome: Outcome.Failed, error: second }
    ]);
  });

  it('retries once, never twice', async () => {
    const { steps, calls } = harness([new Error('1'), new Error('2'), 'ok']);

    await bootWithRepair(steps);

    expect(calls.filter((call) => call === 'attempt')).toHaveLength(2);
  });

  it('shows a refusal at once, without wiping', async () => {
    const refusal = new Refusal(403, 'no access');
    const { steps, calls, reports, failures } = harness([refusal]);

    await bootWithRepair(steps);

    expect(calls).toEqual(['attempt']);
    expect(failures).toEqual([refusal]);
    expect(reports).toEqual([{ attempt: 1, outcome: Outcome.Failed, error: refusal }]);
  });

  it('retries even when the wipe itself throws', async () => {
    const { steps, calls } = harness([new Error('boom'), 'ok'], async () => {
      throw new Error('blocked');
    });

    await bootWithRepair(steps);

    expect(calls).toEqual(['attempt', 'repairing', 'wipe', 'attempt']);
  });

  it('does not let a failing report break the boot', async () => {
    const { steps, calls } = harness([new Error('boom'), 'ok']);
    steps.report = vi.fn(() => {
      throw new Error('offline');
    });

    await bootWithRepair(steps);

    expect(calls).toEqual(['attempt', 'repairing', 'wipe', 'attempt']);
  });
});
