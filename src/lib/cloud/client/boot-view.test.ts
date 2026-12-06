import { describe, expect, it } from 'vitest';
import { BootView, bootViewOf, elapsedOf } from './boot-view';

describe('bootViewOf', () => {
  it('shows a start screen for every phase until the editor is ready', () => {
    for (const phase of ['', 'fetching the repository', 'booting the VM', 'installing dependencies', 'Repairing Feega Cloud…', 'starting Feega']) {
      expect(bootViewOf(phase)).toBe(BootView.Starting);
    }
  });

  it('hands the screen to the editor when it is ready', () => {
    expect(bootViewOf('ready')).toBe(BootView.Ready);
  });

  it('shows the failure and the stopped dev server on their own', () => {
    expect(bootViewOf('failed')).toBe(BootView.Failed);
    expect(bootViewOf('exited')).toBe(BootView.Exited);
  });

  it('shows the out of memory screen on its own', () => {
    expect(bootViewOf('crashed')).toBe(BootView.Crashed);
  });
});

describe('elapsedOf', () => {
  it('writes the time a step has taken', () => {
    expect(elapsedOf(0)).toBe('0 s');
    expect(elapsedOf(7_400)).toBe('7 s');
    expect(elapsedOf(65_000)).toBe('1 min 5 s');
  });
});
