import { describe, expect, it } from 'vitest';
import { ToHost, WebviewUsage, type HostMessage } from '../messages';
import { Size } from './sizes';
import { breakpointOfSize, errorClassOf, watchErrors } from './usage-report';

describe('errorClassOf', () => {
  it('is the error name and a coarse origin, never its message', () => {
    expect(errorClassOf(new TypeError('cannot read /Users/me/secret'))).toBe('TypeError.other');
  });

  it.each([
    [new TypeError('Failed to fetch'), 'TypeError.network'],
    [new DOMException('Blocked a frame with origin', 'SecurityError'), 'SecurityError.bridge'],
    [new Error('postMessage could not be cloned'), 'Error.bridge'],
    [new Error('hydration failed while mounting the component'), 'Error.mount'],
    [new Error('invalid props for Button'), 'Error.props']
  ])('%s is %s', (reason, expected) => {
    expect(errorClassOf(reason)).toBe(expected);
  });

  it('tells a thrown non-error and a cross-origin script error apart', () => {
    expect(errorClassOf('boom /Users/me')).toBe('NonError.other');
    expect(errorClassOf(undefined)).toBe('ScriptError.other');
  });
});

describe('breakpointOfSize', () => {
  it.each([
    [Size.Full, 'base'],
    [Size.Phone, 'base'],
    [Size.Tablet, 'md'],
    [Size.TabletLandscape, 'lg'],
    [Size.Laptop, 'xl'],
    [Size.Custom, 'custom']
  ])('%s is %s', (size, expected) => {
    expect(breakpointOfSize(size)).toBe(expected);
  });
});

describe('watchErrors', () => {
  it('reports an uncaught error and a rejection by class', () => {
    const listeners: Record<string, (e: unknown) => void> = {};
    const sent: HostMessage[] = [];
    watchErrors((m) => void sent.push(m), { addEventListener: (type: string, fn: (e: unknown) => void) => void (listeners[type] = fn) } as unknown as Window);

    listeners.error({ error: new RangeError('x') });
    listeners.unhandledrejection({ reason: new SyntaxError('y') });

    expect(sent).toEqual([
      { kind: ToHost.Usage, event: WebviewUsage.ErrorWebview, dims: { error_class: 'RangeError.other', area: 'webview' } },
      { kind: ToHost.Usage, event: WebviewUsage.ErrorWebview, dims: { error_class: 'SyntaxError.other', area: 'webview' } }
    ]);
  });
});
