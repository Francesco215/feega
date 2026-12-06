const TIMEOUT_MS = 5000;
const HTTP_ERROR_MIN = 400;
const HTTP_SERVER_ERROR_MIN = 500;

export enum AppState {
  Loads = 'loads',
  Rejects = 'rejects',
  Crashes = 'crashes',
  Silent = 'silent'
}

export const SHARES_WHEN: Record<AppState, boolean> = {
  [AppState.Loads]: true,
  [AppState.Crashes]: true,
  [AppState.Rejects]: false,
  [AppState.Silent]: false
};

export async function appStateOf(url: string): Promise<AppState> {
  const reply = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() => null);
  reply?.body?.cancel();
  if (!reply) {
    return AppState.Silent;
  }
  if (reply.status >= HTTP_SERVER_ERROR_MIN) {
    return AppState.Crashes;
  }

  return reply.status >= HTTP_ERROR_MIN ? AppState.Rejects : AppState.Loads;
}
