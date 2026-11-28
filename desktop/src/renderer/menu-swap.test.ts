import { describe, expect, it } from 'vitest';
import { coverEditor, revealEditor, type Swap } from './menu-swap';

const recorder = (url: string | null = 'data:image/png;base64,x') => {
  const log: string[] = [];
  const swap: Swap = {
    capture: async () => {
      log.push('capture');
      return url;
    },
    mount: async () => {
      log.push('mount');
    },
    unmount: () => {
      log.push('unmount');
    },
    setEditorHidden: async (hidden) => {
      log.push(hidden ? 'hide' : 'show');
    }
  };
  return { log, swap };
};

describe('coverEditor', () => {
  it('pinta lo snapshot prima di nascondere la vista nativa', async () => {
    const { log, swap } = recorder();
    await coverEditor(swap);
    expect(log).toEqual(['capture', 'mount', 'hide']);
  });

  it('senza snapshot nasconde comunque la vista', async () => {
    const { log, swap } = recorder(null);
    await coverEditor(swap);
    expect(log).toEqual(['capture', 'hide']);
  });
});

describe('revealEditor', () => {
  it('toglie lo snapshot solo dopo che la vista nativa e tornata', async () => {
    const { log, swap } = recorder();
    await revealEditor(swap);
    expect(log).toEqual(['show', 'unmount']);
  });
});
