export type Store = Pick<Storage, 'getItem' | 'setItem'>;

const KEY = 'feega-cloud-onboarded';
const DONE = '1';

export const CLOUD_STEPS = ['welcome', 'sign_in', 'support'];

export type Slide = { step: string };

export const cloudSlides = <T extends Slide>(slides: T[]) => slides.filter((slide) => CLOUD_STEPS.includes(slide.step));

export function onboarded(storage: Store) {
  try {
    return storage.getItem(KEY) === DONE;
  } catch {
    return false;
  }
}

export function finishOnboarding(storage: Store) {
  try {
    storage.setItem(KEY, DONE);
  } catch {
    return;
  }
}
