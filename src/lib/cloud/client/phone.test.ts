import { describe, expect, it } from 'vitest';
import { Layout, Pane, Sheet, PHONE_MAX_PX, SHEET_DRAG_PX, layoutOf, sheetAfterDrag, shiftOf, tapOutside } from './phone';

describe('layoutOf', () => {
  it('a phone width is the phone layout', () => {
    expect(layoutOf(PHONE_MAX_PX)).toBe(Layout.Phone);
  });

  it('a wider window keeps the desktop layout', () => {
    expect(layoutOf(PHONE_MAX_PX + 1)).toBe(Layout.Desktop);
  });

  it('an unmeasured width keeps the desktop layout', () => {
    expect(layoutOf(0)).toBe(Layout.Desktop);
  });
});

describe('shiftOf', () => {
  it('the preview starts full screen', () => {
    expect(shiftOf(Pane.Preview)).toBe(-90);
  });

  it('the left bar leaves the preview edge visible on the right', () => {
    expect(shiftOf(Pane.Left)).toBe(0);
  });

  it('the right bar leaves the preview edge visible on the left', () => {
    expect(shiftOf(Pane.Right)).toBe(-180);
  });
});

describe('tapOutside', () => {
  it('tapping the visible preview from a bar returns to the preview', () => {
    expect(tapOutside(Pane.Left)).toBe(Pane.Preview);
    expect(tapOutside(Pane.Right)).toBe(Pane.Preview);
  });

  it('tapping the preview while on it stays there', () => {
    expect(tapOutside(Pane.Preview)).toBe(Pane.Preview);
  });
});

describe('sheetAfterDrag', () => {
  it('a drag down past the threshold closes the sheet', () => {
    expect(sheetAfterDrag(SHEET_DRAG_PX + 1)).toBe(Sheet.Closed);
  });

  it('a short drag keeps it open', () => {
    expect(sheetAfterDrag(SHEET_DRAG_PX - 1)).toBe(Sheet.Open);
  });

  it('a drag up keeps it open', () => {
    expect(sheetAfterDrag(-200)).toBe(Sheet.Open);
  });
});
