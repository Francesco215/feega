type Disposable = { teardown: () => void };

export function vmSlot<T extends Disposable>(boot: () => Promise<T>) {
  let spare: Promise<T> | null = null;
  let open: Promise<T> | null = null;

  function warm() {
    if (spare || open) {
      return;
    }

    spare = boot();
    spare.catch(() => (spare = null));
  }

  function take() {
    open?.then((vm) => vm.teardown()).catch(() => undefined);
    const next = spare ?? boot();
    spare = null;
    open = next;

    return next;
  }

  async function discard() {
    const stale = [spare, open];
    spare = null;
    open = null;
    await Promise.all(stale.map((vm) => vm?.then((ready) => ready.teardown()).catch(() => undefined)));
  }

  return { warm, take, discard };
}
