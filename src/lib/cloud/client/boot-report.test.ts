import { describe, expect, it } from 'vitest';
import { Refusal } from './boot-error';
import { Outcome } from './boot-repair';
import { bootReportOf, crashReportOf, Temperature, temperatureOf, markOpened } from './boot-report';

const context = { stage: 'fetching the repository', repo: 'ada/site', engine: 'Safari', assetVersion: 'v1', temperature: Temperature.Warm };

function memory(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };
}

describe('the report of a killed tab', () => {
  it('names the last stage the dead page reached and the build it ran', () => {
    const trail = { stage: 'starting Feega', repo: 'ada/site', at: 5, assetVersion: 'old', attempt: 2 };

    expect(crashReportOf(trail, 'Safari', Temperature.Cold)).toMatchObject({
      stage: 'starting Feega',
      attempt: 2,
      outcome: 'crashed',
      temperature: 'cold',
      message: 'the tab was killed after starting Feega',
      name: 'TabKilled',
      repo: 'ada/site',
      engine: 'Safari',
      assetVersion: 'old'
    });
  });
});

describe('the report of a boot failure', () => {
  it('names the stage, the attempt, the first cause and the first frames', () => {
    const error = Object.assign(new TypeError('Load failed'), { stack: 'fetched@http://x/a.js:1:2\nrepoAt@http://x/a.js:3:4' });

    expect(bootReportOf({ ...context, attempt: 1, outcome: Outcome.Repairing, error })).toEqual({
      stage: 'fetching the repository',
      attempt: 1,
      outcome: 'repairing',
      temperature: 'warm',
      message: 'Load failed',
      name: 'TypeError',
      frames: ['fetched@http://x/a.js:1:2', 'repoAt@http://x/a.js:3:4'],
      repo: 'ada/site',
      engine: 'Safari',
      assetVersion: 'v1'
    });
  });

  it('carries the HTTP status of a refusal', () => {
    const report = bootReportOf({ ...context, attempt: 1, outcome: Outcome.Failed, error: new Refusal(502, 'bad gateway') });

    expect(report.status).toBe(502);
  });
});

describe('a cold or warm open', () => {
  it('is cold until one open reached the editor', () => {
    const store = memory();

    expect(temperatureOf(store)).toBe(Temperature.Cold);
    markOpened(store);
    expect(temperatureOf(store)).toBe(Temperature.Warm);
  });

  it('is cold when the browser refuses storage', () => {
    const refusing = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      }
    };

    expect(temperatureOf(refusing)).toBe(Temperature.Cold);
    expect(() => markOpened(refusing)).not.toThrow();
  });
});
