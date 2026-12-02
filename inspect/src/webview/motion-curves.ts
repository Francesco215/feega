import { parseEasing, sampleEasing } from '@feega/live-edit/motion-easing';
import type { Track } from './motion-timeline';

export const SEGMENT_PROP = 'animation-timing-function';

export type Segment = { from: number; to: number; easing: string; own: boolean };

export function segmentsOf(track: Track): Segment[] {
  const offsets = [...new Set([0, ...track.stops.map((s) => s.offset), 1])].sort((a, b) => a - b);
  const declared = (offset: number) => track.rule?.stops.find((s) => s.offset === offset)?.decls[SEGMENT_PROP];

  return offsets.slice(0, -1).map((from, i) => {
    const own = declared(from);

    return { from, to: offsets[i + 1], easing: own ?? track.easing, own: own !== undefined };
  });
}

export function curvePath(easing: string, width: number, height: number, samples: number): string {
  const parsed = parseEasing(easing);

  return Array.from({ length: samples + 1 }, (_, i) => {
    const x = i / samples;
    const y = parsed ? sampleEasing(parsed, x) : x;

    return `${i === 0 ? 'M' : 'L'}${Math.round(x * width * 100) / 100},${Math.round((height - y * height) * 100) / 100}`;
  }).join(' ');
}
