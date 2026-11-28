import { describe, expect, it } from 'vitest';
import { MenuState, menuLayer, type LayerView } from './menu-layer';

const fake = () => {
  const log: string[] = [];
  const view: LayerView = {
    setVisible: (visible) => log.push(visible ? 'visible' : 'hidden'),
    setBounds: ({ width, height }) => log.push(`bounds ${width}x${height}`),
    focus: () => log.push('focus')
  };
  const layer = menuLayer(view, { raise: () => log.push('raise'), size: () => [800, 600] });
  return { log, layer };
};

describe('menuLayer', () => {
  it('starts hidden', () => {
    const { log } = fake();
    expect(log).toEqual(['hidden']);
  });

  it('opens above every editor view, covering the window', () => {
    const { log, layer } = fake();
    layer.show(MenuState.Open);
    expect(log.slice(1)).toEqual(['raise', 'bounds 800x600', 'visible', 'focus']);
    expect(layer.state()).toBe(MenuState.Open);
  });

  it('closes by hiding only itself', () => {
    const { log, layer } = fake();
    layer.show(MenuState.Open);
    layer.show(MenuState.Closed);
    expect(log.at(-1)).toBe('hidden');
    expect(log.filter((line) => line === 'raise')).toHaveLength(1);
  });

  it('follows the window size while open', () => {
    const { log, layer } = fake();
    layer.show(MenuState.Open);
    layer.resize();
    expect(log.at(-1)).toBe('bounds 800x600');
  });
});
