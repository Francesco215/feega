import { describe, expect, it } from 'vitest';
import { frameDue, lightAt, GLOW_FPS } from './hero-glow';

const FRAME_MS = 1000 / GLOW_FPS;

describe('hero glow pacing', () => {
  it('skips frames closer than the glow frame rate', () => {
    expect(frameDue(0, FRAME_MS / 2)).toBe(false);
  });

  it('draws once a frame interval has passed', () => {
    expect(frameDue(0, FRAME_MS)).toBe(true);
  });
});

describe('hero glow light', () => {
  const view = { width: 1600, height: 600 };

  it('is dark in the middle of the hole', () => {
    expect(lightAt(0.5, 0.42, 0, view).hole).toBeGreaterThan(0.9);
  });

  it('is brightest on the ring', () => {
    const ring = lightAt(0.5, 0.42 - 0.2 * 1.08 * 0.72, 0, view).level;
    const far = lightAt(0.05, 0.95, 0, view).level;

    expect(ring).toBeGreaterThan(far);
  });
});
