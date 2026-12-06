import { SHARE_LIVE } from '../../../../packages/share-protocol/src/live';

export enum Stage {
  Installing = 'installing',
  Starting = 'starting',
  Ready = 'ready',
  Failed = 'failed'
}

export const STAGE_FILE = '/vercel/.feega-stage';
export const HOST_TARBALL = '/vercel/feega-host.tgz';

const APP_DIR = '/vercel/app';
const HOST_DIR = '/vercel/feegahost';
const HOST_ENTRY = `${HOST_DIR}/node_modules/feega/cli.cjs`;
const HOST_PID = '/vercel/feega.pid';
const HOST_LOG = '/vercel/feega.log';
export { SHARE_LIVE };
const NO_UPDATE_ENV = 'FEEGA_NO_UPDATE';
const EDITOR_PORT = 4701;
const READY_WAIT_SECONDS = 120;

const FAILED_PREFIX = `${Stage.Failed}:`;
const STAGE_BOOTSTRAP = 'bootstrap';
const STAGE_SHARE = 'share';
const LAST_LINE_CHARS = 300;

const REPO = /^[a-z0-9_.-]+\/[a-z0-9_.-]+$/;
const SHA = /^[0-9a-f]{6,64}$/;
const HOST_PACKAGE = /^(feega@[0-9A-Za-z.-]+|\/vercel\/[A-Za-z0-9._-]+\.tgz)$/;

const STAGES: readonly string[] = Object.values(Stage);

export type Bootstrap = { repo: string; sha: string; hostPackage: string };

export type Failure = { stage: string; reason: string };

export type HostShare = { sid: string; hostToken: string; url: string; expiresAt: string };

function plain(pattern: RegExp, value: string, what: string): string {
  if (!pattern.test(value)) {
    throw new Error(`bootstrap: ${what} is not plain: ${value}`);
  }

  return value;
}

export function hostScript(): string {
  return [
    `if [ -f ${HOST_PID} ] && kill -0 "$(cat ${HOST_PID})" 2>/dev/null; then exit 0; fi`,
    `cd ${APP_DIR}`,
    `export ${NO_UPDATE_ENV}=1`,
    `nohup node ${HOST_ENTRY} ${APP_DIR} --no-open --port ${EDITOR_PORT} > ${HOST_LOG} 2>&1 &`,
    `echo $! > ${HOST_PID}`
  ].join('\n');
}

export function bootstrapScript({ repo, sha, hostPackage }: Bootstrap): string {
  const name = plain(REPO, repo, 'repo');
  const commit = plain(SHA, sha, 'sha');
  const pack = plain(HOST_PACKAGE, hostPackage, 'host package');

  return [
    'set -e',
    `trap 'echo ${Stage.Failed} > ${STAGE_FILE}' ERR`,
    `echo ${Stage.Installing} > ${STAGE_FILE}`,
    `mkdir -p ${APP_DIR} ${HOST_DIR}`,
    `npm install --prefix ${HOST_DIR} --no-audit --no-fund --loglevel=error ${pack}`,
    `cd ${APP_DIR}`,
    `curl -fsSL https://api.github.com/repos/${name}/tarball/${commit} | tar xz --strip-components=1`,
    'git init -q',
    `git remote add origin https://github.com/${name}.git`,
    'corepack enable',
    'if [ -f pnpm-lock.yaml ]; then pnpm install --frozen-lockfile; elif [ -f yarn.lock ]; then yarn install --frozen-lockfile; elif [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi',
    `echo ${Stage.Starting} > ${STAGE_FILE}`,
    hostScript(),
    `for i in $(seq 1 ${READY_WAIT_SECONDS}); do grep -q '${SHARE_LIVE}' ${HOST_LOG} && break; sleep 1; done`,
    `if ! grep -q '${SHARE_LIVE}' ${HOST_LOG}; then echo "${FAILED_PREFIX}${STAGE_SHARE}:$(grep 'feega:' ${HOST_LOG} | tail -n 1 | tr -d '\\r' | cut -c1-${LAST_LINE_CHARS})" > ${STAGE_FILE}; exit 1; fi`,
    `echo ${Stage.Ready} > ${STAGE_FILE}`
  ].join('\n');
}

export const wakeProbe = (): string => `grep -q '${SHARE_LIVE}' ${HOST_LOG} && echo ${Stage.Ready} || echo ${Stage.Starting}`;

export function hostEnv({ sid, hostToken, url, expiresAt }: HostShare): Record<string, string> {
  return { FEEGA_SHARE_SID: sid, FEEGA_SHARE_HOST_TOKEN: hostToken, FEEGA_SHARE_URL: url, FEEGA_SHARE_EXPIRES_AT: expiresAt };
}

export function failureOf(output: string): Failure | null {
  const text = output.trim();
  if (text === Stage.Failed) {
    return { stage: STAGE_BOOTSTRAP, reason: '' };
  }

  return text.startsWith(FAILED_PREFIX) ? parseFailure(text.slice(FAILED_PREFIX.length)) : null;
}

export function parseFailure(stored: string): Failure {
  const at = stored.indexOf(':');

  return at < 0 ? { stage: stored, reason: '' } : { stage: stored.slice(0, at), reason: stored.slice(at + 1) };
}

export const storeFailure = ({ stage, reason }: Failure): string => (reason ? `${stage}:${reason}` : stage);

export function stageOf(output: string): Stage | null {
  const text = output.trim();
  if (failureOf(text)) {
    return Stage.Failed;
  }

  return STAGES.includes(text) ? (text as Stage) : null;
}
