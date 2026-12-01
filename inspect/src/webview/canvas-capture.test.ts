import { afterEach, describe, expect, it, vi } from 'vitest';
import { LOAD_TIMEOUT_MS, MAX_SNAP_HEIGHT, THUMB_WIDTH, capturer, scaleOf } from './canvas-capture';
import type { SnapJob } from './canvas-snaps';

describe('scaleOf', () => {
  it('shrinks a desktop page to the thumbnail width', () => {
    expect(scaleOf(1440) * 1440).toBeCloseTo(THUMB_WIDTH);
  });

  it('never enlarges a narrow page', () => {
    expect(scaleOf(390)).toBe(1);
  });

  it('keeps the tallest picture under the canvas limit of the browser', () => {
    expect(MAX_SNAP_HEIGHT * scaleOf(390)).toBeLessThan(16384);
  });
});

describe('capturer', () => {
  afterEach(() => (vi.unstubAllGlobals(), vi.useRealTimers()));

  it('loads the page under the path prefix of the app, as in the browser VM preview', async () => {
    vi.useFakeTimers();
    const frame = { style: {}, src: '', setAttribute: () => undefined, addEventListener: () => undefined, remove: () => undefined };
    vi.stubGlobal('document', { createElement: () => frame, body: { appendChild: () => undefined } });
    vi.stubGlobal('console', { ...console, warn: () => undefined });

    const done = capturer('http://localhost:4700/preview/5173/')({ target: '/about', device: { w: 390, h: 800 } } as SnapJob);
    await vi.advanceTimersByTimeAsync(LOAD_TIMEOUT_MS);
    await done;

    expect(frame.src).toBe('http://localhost:4700/preview/5173/about');
  });
});
