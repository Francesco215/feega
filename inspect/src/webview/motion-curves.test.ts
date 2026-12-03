import { describe, expect, it } from 'vitest';
import { scanMotion } from '@feega/live-edit/motion-scan';
import type { LiveAnimation } from '../messages';
import { curvePath, segmentsOf } from './motion-curves';
import { tracksOf } from './motion-timeline';

const CSS = `@keyframes pop {
  from { opacity: 0; animation-timing-function: cubic-bezier(0.87, 0, 0.13, 1); }
  60% { opacity: 0.5; }
  to { opacity: 1; }
}
.badge { animation: pop 800ms ease-out 200ms both; }
`;

const live = (patch: Partial<LiveAnimation> = {}): LiveAnimation => ({
  id: 'a',
  source: 'src/App.jsx:3:5',
  classes: 'badge',
  kind: 'animation',
  name: 'pop',
  duration: 800,
  delay: 200,
  iterations: 1,
  easing: 'ease-out',
  stops: [{ offset: 0, props: {} }, { offset: 0.6, props: {} }, { offset: 1, props: {} }],
  ...patch
});

describe('segmentsOf', () => {
  const [track] = tracksOf([live()], scanMotion({ 'src/a.css': CSS }));

  it('makes one segment between each pair of keyframes', () => {
    expect(segmentsOf(track).map((s) => [s.from, s.to])).toEqual([[0, 0.6], [0.6, 1]]);
  });

  it('takes the curve a keyframe declares for the segment that starts there', () => {
    expect(segmentsOf(track)[0].easing).toBe('cubic-bezier(0.87, 0, 0.13, 1)');
  });

  it('falls back to the whole animation curve', () => {
    expect(segmentsOf(track)[1].easing).toBe('ease-out');
  });

  it('marks which segments declare their own curve', () => {
    expect(segmentsOf(track).map((s) => s.own)).toEqual([true, false]);
  });

  it('closes an animation that only declares its end', () => {
    const [only] = tracksOf([live({ stops: [{ offset: 1, props: {} }] })], scanMotion({ 'src/a.css': CSS }));

    expect(segmentsOf(only).map((s) => [s.from, s.to])).toEqual([[0, 1]]);
  });
});

describe('curvePath', () => {
  it('draws a straight line for linear', () => {
    expect(curvePath('linear', 10, 10, 2)).toBe('M0,10 L5,5 L10,0');
  });

  it('keeps inside the box for a plain ease', () => {
    const numbers = curvePath('ease', 100, 20, 12).match(/-?[\d.]+/g)!.map(Number);

    expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0);
  });

  it('falls back to a straight line for an unknown curve', () => {
    expect(curvePath('whatever', 10, 10, 2)).toBe('M0,10 L5,5 L10,0');
  });
});
