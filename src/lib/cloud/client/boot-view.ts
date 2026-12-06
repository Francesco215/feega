export enum BootView {
  Starting = 'starting',
  Ready = 'ready',
  Failed = 'failed',
  Exited = 'exited',
  Crashed = 'crashed'
}

export enum Screen {
  Picker = 'picker',
  Branch = 'branch',
  Boot = 'boot'
}

export const PHASE_EVENT = 'feega-phase';
export const ACCESS_EVENT = 'feega-access';
export const OPENING_EVENT = 'feega-opening';

const VIEW_OF_PHASE: Record<string, BootView> = {
  ready: BootView.Ready,
  failed: BootView.Failed,
  exited: BootView.Exited,
  crashed: BootView.Crashed
};

export const bootViewOf = (phase: string) => VIEW_OF_PHASE[phase] ?? BootView.Starting;

export enum ProblemKind {
  Link = 'link',
  Retry = 'retry'
}

export type ProblemAction = { kind: ProblemKind.Link; label: string; href: string } | { kind: ProblemKind.Retry; label: string; disabled: boolean };

export type Problem = { title: string; cause: string; errorId?: string; reason?: string; action: ProblemAction | null };

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;

export function elapsedOf(ms: number): string {
  const seconds = Math.floor(ms / MS_PER_SECOND);
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);

  return minutes > 0 ? `${minutes} min ${seconds % SECONDS_PER_MINUTE} s` : `${seconds} s`;
}
