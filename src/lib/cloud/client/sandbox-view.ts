import { appNotice, failureText, type AppReport, type Failure } from './sandbox-failure';

export enum Phase {
  Opening = 'opening',
  Ready = 'ready',
  Warning = 'warning',
  Asleep = 'asleep',
  Failed = 'failed'
}

export enum Action {
  None = 'none',
  OpenEditor = 'open_editor',
  Stay = 'stay',
  Wake = 'wake',
  Retry = 'retry'
}

export type ViewInput = { state: string | null; warnInMs: number | null; member: boolean; failure?: Failure; app?: AppReport };

export type View = { phase: Phase; message: string; action: Action };

const MS_PER_SECOND = 1000;
const LIVE = 'Your project is live.';
const HOST_OFFLINE = 'Host offline. Read only.';

const BUILDING: ReadonlySet<string> = new Set(['creating', 'installing', 'starting']);
const SERVING: ReadonlySet<string> = new Set(['running', 'warning']);

const asleep = (member: boolean): View => (member ? { phase: Phase.Asleep, message: 'Paused to save resources. Wake it to keep editing.', action: Action.Wake } : { phase: Phase.Asleep, message: HOST_OFFLINE, action: Action.None });

export function viewOf({ state, warnInMs, member, failure, app = null }: ViewInput): View {
  if (state !== null && BUILDING.has(state)) {
    return { phase: Phase.Opening, message: 'Starting your project', action: Action.None };
  }
  if (state === 'failed') {
    return { phase: Phase.Failed, message: failure ? failureText(failure) : 'The sandbox could not start.', action: member ? Action.Retry : Action.None };
  }
  if (state !== null && SERVING.has(state) && warnInMs !== null) {
    return { phase: Phase.Warning, message: `Stops in ${Math.ceil(warnInMs / MS_PER_SECOND)} s`, action: member ? Action.Stay : Action.None };
  }
  if (state !== null && SERVING.has(state)) {
    return { phase: Phase.Ready, message: [LIVE, appNotice(app)].filter(Boolean).join(' '), action: Action.OpenEditor };
  }

  return asleep(member);
}
