import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { installBridge, KEY } from './bridge.js';

function bridged(body: string) {
  const win = new JSDOM(`<body>${body}</body>`, { url: 'http://localhost:5173/' }).window;
  const sent: Record<string, unknown>[] = [];
  installBridge(win as unknown as Window, { emit: (message: Record<string, unknown>) => sent.push(message) });
  const press = (target: Element, init: KeyboardEventInit) => {
    const event = new win.KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);

    return event;
  };
  const keys = () => sent.filter((m) => m.type === KEY);

  return { win, press, keys };
}

describe('undo keys pressed inside the page', () => {
  it('Cmd+Z goes to the editor and the browser does not act on it', () => {
    const { win, press, keys } = bridged('<p>hi</p>');

    const event = press(win.document.body, { key: 'z', code: 'KeyZ', metaKey: true });

    expect(keys()).toEqual([{ type: KEY, key: 'z', code: 'KeyZ', shiftKey: false, metaKey: true, ctrlKey: false }]);
    expect(event.defaultPrevented).toBe(true);
  });

  it('Cmd+Shift+Z and Ctrl+Z go too', () => {
    const { win, press, keys } = bridged('<p>hi</p>');

    press(win.document.body, { key: 'Z', code: 'KeyZ', metaKey: true, shiftKey: true });
    press(win.document.body, { key: 'z', code: 'KeyZ', ctrlKey: true });

    expect(keys()).toHaveLength(2);
  });

  it('stay with the page while the user types in a field', () => {
    const { win, press, keys } = bridged('<input id="a"><div id="b" contenteditable="true"></div>');

    const inField = press(win.document.getElementById('a')!, { key: 'z', metaKey: true });
    const inEditable = press(win.document.getElementById('b')!, { key: 'z', metaKey: true });

    expect(keys()).toEqual([]);
    expect(inField.defaultPrevented).toBe(false);
    expect(inEditable.defaultPrevented).toBe(false);
  });

  it('other shortcuts are left alone', () => {
    const { win, press, keys } = bridged('<p>hi</p>');

    const event = press(win.document.body, { key: 'c', metaKey: true });
    press(win.document.body, { key: 'z' });

    expect(keys()).toEqual([]);
    expect(event.defaultPrevented).toBe(false);
  });
});
