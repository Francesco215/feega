import type { SigningKey } from '../../packages/share-protocol/src/token';
import type { Session } from './session';

export type Env = {
  SESSION: DurableObjectNamespace<Session>;
  RELAY_SIGNING_SECRET: string;
  RELAY_SIGNING_KID?: string;
  RELAY_SIGNING_SECRET_PREVIOUS?: string;
  RELAY_SIGNING_KID_PREVIOUS?: string;
  VISITOR_BASE: string;
  WEB_ORIGIN: string;
  ASK_TIMEOUT_MS?: string;
  MESSAGE_BURST?: string;
  MESSAGES_PER_SECOND?: string;
};

export const keysOf = (env: Env): SigningKey[] => [
  { kid: env.RELAY_SIGNING_KID ?? '', secret: env.RELAY_SIGNING_SECRET },
  ...(env.RELAY_SIGNING_SECRET_PREVIOUS ? [{ kid: env.RELAY_SIGNING_KID_PREVIOUS ?? '', secret: env.RELAY_SIGNING_SECRET_PREVIOUS }] : [])
];

export const signingKeyOf = (env: Env): string | SigningKey => (env.RELAY_SIGNING_KID ? { kid: env.RELAY_SIGNING_KID, secret: env.RELAY_SIGNING_SECRET } : env.RELAY_SIGNING_SECRET);

export const INTENT_HEADER = 'x-feega-intent';
export const EXP_HEADER = 'x-feega-exp';
export const SID_HEADER = 'x-feega-sid';
export const ASK_HEADER = 'x-feega-ask';

export enum Intent {
  Host = 'host',
  Visitor = 'visitor',
  Ask = 'ask',
  Close = 'close'
}

export enum CloseCode {
  Normal = 1000,
  GoingAway = 1001,
  HostGone = 1012,
  Idle = 4000,
  Replaced = 4001,
  Expired = 4002,
  Kicked = 4003,
  Closed = 4004
}
