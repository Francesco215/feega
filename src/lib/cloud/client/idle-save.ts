const IDLE_TIMEOUT_MS = 10_000;
const NO_IDLE_DELAY_MS = 500;

export type IdleHost = {
  requestIdleCallback?: (run: () => void, options: { timeout: number }) => number;
  setTimeout: (run: () => void, ms: number) => unknown;
  onHide: (listener: () => void) => void;
};

export function saveWhenIdle(save: () => Promise<void>, host: IdleHost): Promise<void> {
  return new Promise((resolve, reject) => {
    let pending = true;
    const flush = () => {
      if (!pending) {
        return;
      }

      pending = false;
      save().then(resolve, reject);
    };

    host.onHide(flush);
    if (host.requestIdleCallback) {
      host.requestIdleCallback(flush, { timeout: IDLE_TIMEOUT_MS });
      return;
    }

    host.setTimeout(flush, NO_IDLE_DELAY_MS);
  });
}

export const browserHost = (): IdleHost => ({
  requestIdleCallback: 'requestIdleCallback' in window ? window.requestIdleCallback.bind(window) : undefined,
  setTimeout: (run, ms) => setTimeout(run, ms),
  onHide: (listener) => {
    addEventListener('pagehide', listener);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && listener());
  }
});
