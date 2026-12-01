export function prefetcher<T>(load: (key: string) => Promise<T>) {
  const started = new Map<string, Promise<T>>();

  function warm(key: string) {
    if (started.has(key)) {
      return;
    }

    const loading = load(key);
    started.set(key, loading);
    loading.catch(() => started.delete(key));
  }

  function take(key: string) {
    const loading = started.get(key) ?? load(key);
    started.delete(key);
    return loading;
  }

  return { warm, take };
}
