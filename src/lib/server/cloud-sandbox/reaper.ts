import { anomaliesOf } from './anomaly';
import { DAY_WINDOW_MS, IDLE_DELETE_MS, MAX_SESSION_MS, REAP_GRACE_MS, STUCK_MS } from './limits';
import { NotReady, type SandboxRow } from './ledger-db';
import { RunState, type ProviderView } from './provider';
import { closeRow, fail, headroom, stopSandbox, type Deps } from './service';
import { SandboxState, isLive } from './states';

export type Tally = { closed: number; stopped: number; failed: number; capped: number; orphans: number; deleted: number; flagged: number };

enum Verdict {
  Keep = 'keep',
  Close = 'close',
  Stop = 'stop',
  Fail = 'fail',
  Cap = 'cap'
}

const TAG_APP = { app: 'feega-sandbox' };
const FAILED_STAGE_STUCK = 'stuck';

const GONE: ReadonlySet<RunState> = new Set([RunState.Stopped, RunState.Missing, RunState.Failed]);
const BUILDING: ReadonlySet<SandboxState> = new Set([SandboxState.Creating, SandboxState.Installing, SandboxState.Starting]);
const SERVING: ReadonlySet<SandboxState> = new Set([SandboxState.Running, SandboxState.Warning]);

type Case = { row: SandboxRow; view: ProviderView; nowMs: number; overCap: boolean };

const RULES: { when: (input: Case) => boolean; verdict: Verdict }[] = [
  { when: ({ view }) => GONE.has(view.state), verdict: Verdict.Close },
  { when: ({ row, nowMs }) => BUILDING.has(row.state) && nowMs - (row.startedAtMs ?? row.createdAtMs) > STUCK_MS, verdict: Verdict.Fail },
  { when: ({ row, nowMs }) => SERVING.has(row.state) && nowMs > (row.deadlineAtMs ?? 0) + REAP_GRACE_MS, verdict: Verdict.Stop },
  { when: ({ row, overCap }) => SERVING.has(row.state) && overCap, verdict: Verdict.Cap }
];

const verdictOf = (input: Case): Verdict => RULES.find((rule) => rule.when(input))?.verdict ?? Verdict.Keep;

const empty = (): Tally => ({ closed: 0, stopped: 0, failed: 0, capped: 0, orphans: 0, deleted: 0, flagged: 0 });

const TALLY_KEY: Record<Exclude<Verdict, Verdict.Keep>, keyof Tally> = {
  [Verdict.Close]: 'closed',
  [Verdict.Stop]: 'stopped',
  [Verdict.Fail]: 'failed',
  [Verdict.Cap]: 'capped'
};

async function act(deps: Deps, row: SandboxRow, verdict: Exclude<Verdict, Verdict.Keep>): Promise<void> {
  if (verdict === Verdict.Close) {
    await closeRow(deps, row);

    return;
  }
  if (verdict === Verdict.Fail) {
    await fail(deps, row, FAILED_STAGE_STUCK);

    return;
  }

  await stopSandbox(deps, row);
}

async function flagAnomalies(deps: Deps): Promise<number> {
  const nowMs = deps.nowMs();
  const uses = await deps.store.usageSince(nowMs - DAY_WINDOW_MS - MAX_SESSION_MS);
  const resolved = await deps.store.resolvedSince(nowMs - DAY_WINDOW_MS);
  let flagged = 0;

  for (const one of anomaliesOf(uses, nowMs, resolved)) {
    flagged += Number(await deps.store.flag(one.subject, one.id, one.reason, nowMs));
  }

  return flagged;
}

async function flagWhereReady(deps: Deps): Promise<number> {
  try {
    return await flagAnomalies(deps);
  } catch (error) {
    if (error instanceof NotReady) {
      return 0;
    }
    throw error;
  }
}

export async function reap(deps: Deps): Promise<Tally> {
  const tally = empty();
  const nowMs = deps.nowMs();
  const capped = new Map<string, boolean>();

  for (const row of await deps.store.live()) {
    const view = await deps.provider.view(row.providerName);
    if (!capped.has(row.orgId)) {
      capped.set(row.orgId, (await headroom(deps, row.orgId)) !== null);
    }

    const verdict = verdictOf({ row, view, nowMs, overCap: capped.get(row.orgId) ?? false });
    if (verdict === Verdict.Keep) {
      row.shareSessionId && SERVING.has(row.state) && (await deps.shares.touch(row.shareSessionId, nowMs));
      continue;
    }

    await act(deps, row, verdict);
    tally[TALLY_KEY[verdict]]++;
  }

  const known = new Set(await deps.store.names());
  for (const name of await deps.provider.tagged(TAG_APP)) {
    if (known.has(name)) {
      continue;
    }
    await deps.provider.remove(name);
    tally.orphans++;
  }

  for (const row of await deps.store.idle(nowMs - IDLE_DELETE_MS)) {
    await deps.provider.remove(row.providerName);
    await deps.store.move(row.id, [SandboxState.Stopped], SandboxState.Deleted);
    tally.deleted++;
  }

  tally.flagged = await flagWhereReady(deps);

  return tally;
}

export async function stopAll(deps: Deps): Promise<{ stopped: number }> {
  const names = await deps.provider.tagged(TAG_APP);

  for (const name of names) {
    await deps.provider.stop(name);
  }
  const rows = await deps.store.live().catch((error: unknown) => {
    if (error instanceof NotReady) {
      return [];
    }
    throw error;
  });
  for (const row of rows.filter((one) => isLive(one.state))) {
    await closeRow(deps, row);
  }

  return { stopped: names.length };
}
