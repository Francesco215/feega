import { describe, expect, it } from 'vitest';
import { Entry } from './crash-trail';
import { CrashAction, crashScreenOf } from './crash-screen';

describe('the screen after a killed tab', () => {
  it('says the project needs more memory than this browser gives it', () => {
    expect(crashScreenOf(Entry.Explain).body).toBe('This project needs more memory than this browser gives it. Open it on your computer (npx feega or the desktop app) or share a Live link.');
  });

  it('offers the computer, a Live link and one retry the first time', () => {
    expect(crashScreenOf(Entry.Explain).actions.map((action) => action.kind)).toEqual([CrashAction.Computer, CrashAction.Live, CrashAction.Retry]);
  });

  it('stops offering a retry once the retry crashed too', () => {
    expect(crashScreenOf(Entry.ExplainFinal).actions.map((action) => action.kind)).toEqual([CrashAction.Computer, CrashAction.Live]);
  });

  it('points the computer and Live buttons at the docs', () => {
    const [computer, live] = crashScreenOf(Entry.Explain).actions;

    expect(computer.url).toBe('https://docs.feega.app/getting-started/quick-start/');
    expect(live.url).toBe('https://docs.feega.app/editing/collaborate-live/');
  });
});
