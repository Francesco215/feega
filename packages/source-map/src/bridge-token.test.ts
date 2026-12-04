import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { installBridge } from './bridge.js';

function bridged() {
  const win = new JSDOM('<body><h1>Title</h1></body>').window;
  installBridge(win as unknown as Window);
  const parent = { postMessage: () => undefined };
  const send = (data: Record<string, unknown>) => win.dispatchEvent(new win.MessageEvent('message', { data, source: parent as unknown as Window }));
  const read = (name: string) => win.document.documentElement.style.getPropertyValue(name);

  return { send, read };
}

describe('token preview', () => {
  it('sets the variable on the page root, so everything that uses it follows', () => {
    const { send, read } = bridged();
    send({ type: 'feega:token', name: '--color-brand', value: '#ff0000' });

    expect(read('--color-brand')).toBe('#ff0000');
  });

  it('a later value replaces the earlier one', () => {
    const { send, read } = bridged();
    send({ type: 'feega:token', name: '--spacing', value: '4px' });
    send({ type: 'feega:token', name: '--spacing', value: '6px' });

    expect(read('--spacing')).toBe('6px');
  });

  it('a null value hands the variable back to the stylesheet', () => {
    const { send, read } = bridged();
    send({ type: 'feega:token', name: '--spacing', value: '4px' });
    send({ type: 'feega:token', name: '--spacing', value: null });

    expect(read('--spacing')).toBe('');
  });
});
