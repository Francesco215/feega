import { describe, expect, it } from 'vitest';
import { BottomPanel, shownPanel } from './bottom-panel';

describe('shownPanel', () => {
  it('shows nothing when both are closed', () => {
    expect(shownPanel({ motion: false, logs: false })).toBe(BottomPanel.None);
  });

  it('shows the one that is open', () => {
    expect(shownPanel({ motion: true, logs: false })).toBe(BottomPanel.Motion);
    expect(shownPanel({ motion: false, logs: true })).toBe(BottomPanel.Logs);
  });

  it('shows one panel when both claim the slot', () => {
    expect(shownPanel({ motion: true, logs: true })).toBe(BottomPanel.Motion);
  });
});
