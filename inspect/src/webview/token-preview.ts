export type SendToken = (name: string, value: string | null) => void;

export function tokenPreview(send: SendToken) {
  const shown = new Set<string>();
  const saved = new Set<string>();

  const release = (name: string) => {
    shown.delete(name);
    saved.delete(name);
    send(name, null);
  };

  return {
    show(name: string, value: string) {
      shown.add(name);
      send(name, value);
    },
    save(name: string) {
      saved.add(name);
    },
    close(name: string) {
      if (shown.has(name) && !saved.has(name)) {
        release(name);
      }
    },
    caughtUp() {
      [...shown].forEach(release);
    }
  };
}
