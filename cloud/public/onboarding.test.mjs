import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLOUD_STEPS, cloudSlides, finishOnboarding, onboarded } from './onboarding.js';

const memory = () => {
  const data = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = v) };
};

const blocked = () => {
  throw new Error('blocked');
};

const broken = { getItem: blocked, setItem: blocked };

test('the browser keeps the desktop slides that apply without a local machine', () => {
  const slides = ['welcome', 'local_agents', 'agents', 'sign_in', 'support'].map((step) => ({ step }));
  assert.deepEqual(cloudSlides(slides).map((s) => s.step), CLOUD_STEPS);
});

test('onboarding shows until it is finished', () => {
  const storage = memory();
  assert.equal(onboarded(storage), false);
  finishOnboarding(storage);
  assert.equal(onboarded(storage), true);
});

test('blocked storage shows onboarding and never throws', () => {
  assert.equal(onboarded(broken), false);
  assert.doesNotThrow(() => finishOnboarding(broken));
});
