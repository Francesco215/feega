import { describe, expect, it } from 'vitest';
import { WORST_CASE_CPU_SHARE, bookSession, runningCost, snapshotMicrosPerDay } from './cost';

const HOUR = 3_600_000;

describe('what a provider session cost', () => {
  it('is memory by wall time plus CPU by the active CPU the provider measured', () => {
    const booked = bookSession({ durationMs: HOUR, activeCpuMs: HOUR / 5, deadlineWallMs: null });

    expect(booked).toEqual({ micros: 42_400 + 25_600, worstCase: false });
  });

  it('matches the plan: 1 vCPU and 2 GB for a busy hour is 170 thousandths of a dollar', () => {
    expect(bookSession({ durationMs: HOUR, activeCpuMs: HOUR, deadlineWallMs: null }).micros).toBe(170_400);
  });

  it('books at worst case when the CPU is unknown: 100 percent of the vCPUs', () => {
    expect(bookSession({ durationMs: HOUR, activeCpuMs: null, deadlineWallMs: null })).toEqual({ micros: 170_400, worstCase: true });
    expect(WORST_CASE_CPU_SHARE).toBe(1);
  });

  it('books wall time up to the deadline when the duration is unknown', () => {
    expect(bookSession({ durationMs: null, activeCpuMs: null, deadlineWallMs: HOUR })).toEqual({ micros: 170_400, worstCase: true });
  });

  it('books at least one minute, as the provider bills a one minute minimum', () => {
    expect(bookSession({ durationMs: 2000, activeCpuMs: 0, deadlineWallMs: null }).micros).toBe(Math.round(42_400 / 60));
  });

  it('is zero worth nothing only when there is nothing to book', () => {
    expect(bookSession({ durationMs: null, activeCpuMs: null, deadlineWallMs: null })).toEqual({ micros: 0, worstCase: true });
  });
});

describe('a session still running', () => {
  it('accrues at worst case from its start to now', () => {
    expect(runningCost({ startedAtMs: 0 }, HOUR)).toBe(170_400);
  });
});

describe('snapshots', () => {
  it('cost 8 cents per gigabyte month, shared across thirty days', () => {
    expect(snapshotMicrosPerDay(1_000_000_000)).toBe(Math.round(80_000 / 30));
    expect(snapshotMicrosPerDay(0)).toBe(0);
    expect(snapshotMicrosPerDay(null)).toBe(0);
  });
});
