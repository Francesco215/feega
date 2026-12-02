import type { MotionModel } from '@feega/live-edit/motion-model';
import type { MotionEdit } from '@feega/live-edit/motion-edit';
import type { MotionState } from '../messages';
import { totalOf, tracksOf, type Track } from './motion-timeline';

export const motion = $state<{ open: boolean; model: MotionModel; live: MotionState; selected: string | null; stop: number | null }>({
  open: false,
  model: { keyframes: [], uses: [] },
  live: { animations: [], time: 0, playing: false },
  selected: null,
  stop: null
});

export type MotionDriver = { read: () => void; seek: (time: number) => void; play: (playing: boolean) => void; replay: () => void; trigger: () => void; ease: (id: string, offset: number | null, easing: string) => void; edit: (edit: MotionEdit) => void; scan: () => void };

const NO_DRIVER: MotionDriver = { read: () => undefined, seek: () => undefined, play: () => undefined, replay: () => undefined, trigger: () => undefined, ease: () => undefined, edit: () => undefined, scan: () => undefined };

export let driver: MotionDriver = NO_DRIVER;

export const wireMotion = (next: MotionDriver) => (driver = next);

export const motionTracks = (): Track[] => tracksOf(motion.live.animations, motion.model);

export const motionTotal = () => totalOf(motionTracks());

export const selectedTrack = (): Track | null => motionTracks().find((t) => t.id === motion.selected) ?? null;

export function motionLiveHeard(state: MotionState) {
  motion.live = state;
  const stillThere = state.animations.some((a) => a.id === motion.selected);
  if (!stillThere) {
    motion.selected = null;
    motion.stop = null;
  }
}

export function openMotion(open: boolean) {
  motion.open = open;
  if (open) {
    driver.scan();
    driver.read();
  }
}
