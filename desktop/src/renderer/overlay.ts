export type OverlayState = { menuOpen: boolean; settings: boolean; onboarding: boolean };

export function overlayPlan({ menuOpen, settings, onboarding }: OverlayState) {
  const fullPage = settings || onboarding;
  return { hideEditor: menuOpen || fullPage, snapshot: menuOpen && !fullPage };
}
