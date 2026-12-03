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
