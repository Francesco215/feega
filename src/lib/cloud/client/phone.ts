export const PHONE_MAX_PX = 600;
export const SHEET_DRAG_PX = 80;
export const BAR_SHARE = 90;

export enum Layout {
  Phone = 'phone',
  Desktop = 'desktop'
}

export enum Pane {
  Left = 'left',
  Preview = 'preview',
  Right = 'right'
}

export enum Sheet {
  Open = 'open',
  Closed = 'closed'
}

const SHIFT: Record<Pane, number> = {
  [Pane.Left]: 0,
  [Pane.Preview]: -BAR_SHARE,
  [Pane.Right]: -2 * BAR_SHARE
};

export const layoutOf = (width: number) => (width > 0 && width <= PHONE_MAX_PX ? Layout.Phone : Layout.Desktop);

export const shiftOf = (pane: Pane) => SHIFT[pane];

export const tapOutside = (_pane: Pane) => Pane.Preview;

export const sheetAfterDrag = (dy: number) => (dy > SHEET_DRAG_PX ? Sheet.Closed : Sheet.Open);
