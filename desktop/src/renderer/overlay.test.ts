import { describe, expect, it } from 'vitest';
import { overlayPlan } from './overlay';

const closed = { menuOpen: false, settings: false, onboarding: false };

describe('overlayPlan', () => {
  it('leaves the editor alone when nothing is open', () => {
    expect(overlayPlan(closed)).toEqual({ hideEditor: false, snapshot: false });
  });

  it('keeps a snapshot of the editor under the account menu', () => {
    expect(overlayPlan({ ...closed, menuOpen: true })).toEqual({ hideEditor: true, snapshot: true });
  });

  it('covers the editor with no snapshot for settings and onboarding', () => {
    expect(overlayPlan({ ...closed, settings: true })).toEqual({ hideEditor: true, snapshot: false });
    expect(overlayPlan({ ...closed, onboarding: true })).toEqual({ hideEditor: true, snapshot: false });
  });

  it('drops the snapshot when a full page is also open', () => {
    expect(overlayPlan({ menuOpen: true, settings: true, onboarding: false })).toEqual({ hideEditor: true, snapshot: false });
  });
});
