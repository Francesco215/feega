import { describe, expect, it } from 'vitest';
import { bootFailure, repoLabelOf, type FailureSeat } from './boot-failure';

const NO_CONTENT = 204;
const BAD_REQUEST = 400;
const URL_ANY = new URL('https://oh.feega.app/api/cloud/boot-failure');

const report = {
  stage: 'fetching the repository',
  attempt: 1,
  outcome: 'repairing',
  temperature: 'warm',
  message: 'Load failed',
  name: 'TypeError',
  frames: ['fetched@http://x/app.js:1:2', 'repoAt@http://x/app.js:3:4', 'open@http://x/app.js:5:6', 'extra@http://x/app.js:7:8'],
  repo: 'ada/site',
  engine: 'Mozilla/5.0 (iPhone) Safari',
  assetVersion: 'abc123'
};

function seat() {
  const logged: Record<string, unknown>[] = [];
  const call: FailureSeat = { userId: 'u1', login: 'ada', log: (entry) => logged.push(entry) };

  return { call, logged };
}

describe('the repo name in a boot failure report', () => {
  it('is the name when the user owns the repo', () => {
    expect(repoLabelOf('ada/site', 'ada')).toBe('ada/site');
    expect(repoLabelOf('Ada/site', 'ada')).toBe('Ada/site');
  });

  it('is a hash when someone else owns it', () => {
    const label = repoLabelOf('bob/secret', 'ada');

    expect(label).toMatch(/^[0-9a-f]{12}$/);
    expect(label).toBe(repoLabelOf('bob/secret', 'ada'));
  });

  it('is a hash when the user has no GitHub login', () => {
    expect(repoLabelOf('ada/site', '')).toMatch(/^[0-9a-f]{12}$/);
  });
});

describe('a boot failure report', () => {
  it('is logged with the stage, the first cause and the first frames', async () => {
    const { call, logged } = seat();

    const response = await bootFailure(call, URL_ANY, report);

    expect(response.status).toBe(NO_CONTENT);
    expect(logged).toHaveLength(1);
    expect(logged[0]).toMatchObject({ stage: 'fetching the repository', attempt: 1, outcome: 'repairing', temperature: 'warm', message: 'Load failed', name: 'TypeError', repo: 'ada/site', assetVersion: 'abc123', userId: 'u1' });
    expect(logged[0].frames).toHaveLength(3);
  });

  it('is logged when the tab was killed mid-boot', async () => {
    const { call, logged } = seat();

    const response = await bootFailure(call, URL_ANY, { ...report, outcome: 'crashed', stage: 'starting Feega', message: 'the tab was killed after starting Feega' });

    expect(response.status).toBe(NO_CONTENT);
    expect(logged[0]).toMatchObject({ outcome: 'crashed', stage: 'starting Feega' });
  });

  it('never carries the name of a repo the user does not own', async () => {
    const { call, logged } = seat();

    await bootFailure(call, URL_ANY, { ...report, repo: 'bob/secret' });

    expect(JSON.stringify(logged[0])).not.toContain('bob/secret');
  });

  it('cuts long text', async () => {
    const { call, logged } = seat();

    await bootFailure(call, URL_ANY, { ...report, message: 'x'.repeat(5000) });

    expect((logged[0].message as string).length).toBeLessThanOrEqual(500);
  });

  it('refuses a report without a message', async () => {
    const { call, logged } = seat();

    const response = await bootFailure(call, URL_ANY, { ...report, message: '' });

    expect(response.status).toBe(BAD_REQUEST);
    expect(logged).toEqual([]);
  });

  it('refuses an unknown outcome', async () => {
    const { call, logged } = seat();

    const response = await bootFailure(call, URL_ANY, { ...report, outcome: 'whatever' });

    expect(response.status).toBe(BAD_REQUEST);
    expect(logged).toEqual([]);
  });
});
