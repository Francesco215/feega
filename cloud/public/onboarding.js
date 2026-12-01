const KEY = 'feega-cloud-onboarded';
const DONE = '1';

export const CLOUD_STEPS = ['welcome', 'sign_in', 'support'];

export const cloudSlides = (slides) => slides.filter((slide) => CLOUD_STEPS.includes(slide.step));

export function onboarded(storage) {
  try {
    return storage.getItem(KEY) === DONE;
  } catch {
    return false;
  }
}

export function finishOnboarding(storage) {
  try {
    storage.setItem(KEY, DONE);
  } catch {
    return;
  }
}
