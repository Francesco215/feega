export const MENU_HASH = 'menu';

export enum MenuState {
  Open = 'open',
  Closed = 'closed'
}

export type LayerView = {
  setVisible: (visible: boolean) => void;
  setBounds: (bounds: { x: number; y: number; width: number; height: number }) => void;
  focus: () => void;
};

export type LayerHost = { raise: () => void; size: () => number[] };

export function menuLayer(view: LayerView, host: LayerHost) {
  let state = MenuState.Closed;

  const fit = () => {
    const [width, height] = host.size();
    view.setBounds({ x: 0, y: 0, width, height });
  };

  view.setVisible(false);

  return {
    state: () => state,
    resize: () => {
      if (state === MenuState.Open) {
        fit();
      }
    },
    show: (next: MenuState) => {
      state = next;
      if (next === MenuState.Closed) {
        view.setVisible(false);
        return;
      }
      host.raise();
      fit();
      view.setVisible(true);
      view.focus();
    }
  };
}
