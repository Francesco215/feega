const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export const VCPUS = 1;
export const MEMORY_GB = 2;
export const SANDBOX_IMAGE = 'vercel/sandbox/node:24';
export const IDLE_WINDOW_MS = 5 * MINUTE_MS;
export const SANDBOX_TIMEOUT_MS = IDLE_WINDOW_MS;
export const MAX_SESSION_MS = 4 * HOUR_MS;
export const WARNING_LEAD_MS = MINUTE_MS;
export const EXTEND_SLACK_MS = MINUTE_MS;
export const IDLE_DELETE_MS = 7 * DAY_MS;
export const REAP_GRACE_MS = 2 * MINUTE_MS;
export const SNAPSHOTS_KEPT = 1;
export const DAY_WINDOW_MS = DAY_MS;
export const MONTH_WINDOW_MS = 30 * DAY_MS;
