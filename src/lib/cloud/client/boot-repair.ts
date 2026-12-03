import { Refusal } from './boot-error';

export enum Verdict {
  Repair = 'repair',
  Surface = 'surface'
}

export enum Outcome {
  Repairing = 'repairing',
  Failed = 'failed',
  Crashed = 'crashed'
}

export type Report = { attempt: number; outcome: Outcome; error: unknown };

export type RepairSteps = {
  attempt: () => Promise<void>;
  repairing: () => void;
  wipe: () => Promise<void>;
  report: (report: Report) => void;
  failed: (error: unknown) => void;
};

const FIRST_ATTEMPT = 1;
const SECOND_ATTEMPT = 2;
const SERVER_ERROR = 500;

const answerable = (error: unknown) => error instanceof Refusal && error.status < SERVER_ERROR;

export const repairVerdict = (error: unknown, attempt: number): Verdict => (attempt === FIRST_ATTEMPT && !answerable(error) ? Verdict.Repair : Verdict.Surface);

const quietly = async (step: () => unknown) => {
  try {
    await step();
  } catch {
    return;
  }
};

async function retried({ attempt, report, failed }: RepairSteps) {
  try {
    await attempt();
  } catch (error) {
    await quietly(() => report({ attempt: SECOND_ATTEMPT, outcome: Outcome.Failed, error }));
    failed(error);
  }
}

export async function bootWithRepair(steps: RepairSteps): Promise<void> {
  try {
    await steps.attempt();
  } catch (error) {
    if (repairVerdict(error, FIRST_ATTEMPT) === Verdict.Surface) {
      await quietly(() => steps.report({ attempt: FIRST_ATTEMPT, outcome: Outcome.Failed, error }));
      steps.failed(error);
      return;
    }

    await quietly(() => steps.report({ attempt: FIRST_ATTEMPT, outcome: Outcome.Repairing, error }));
    steps.repairing();
    await quietly(steps.wipe);
    await retried(steps);
  }
}
