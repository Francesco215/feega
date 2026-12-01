import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { roomOf } from './code';
import { checkoutOf, sameRepo, type Git } from './checkout';
import { changedPaths, fileSync, insideOf, synced, type Disk } from './sync';
import { cloudSession, Mode } from './session';

const codeFor = (room: object) => `${Buffer.from(JSON.stringify(room)).toString('base64url')}.sig`;

describe('the connect code', () => {
  it('names the repo and branch of its room', () => {
    expect(roomOf(codeFor({ repo: 'ada/site', ref: 'main', exp: 1 }))).toEqual({ repo: 'ada/site', ref: 'main' });
  });

  it('is nothing when it cannot be read', () => {
    expect(roomOf('junk')).toBeNull();
    expect(roomOf(codeFor({ ref: 'main' }))).toBeNull();
  });
});

describe('the checkout', () => {
  it('is the same repo whatever the remote spelling', () => {
    expect(sameRepo('git@github.com:Ada/Site.git', 'ada/site')).toBe(true);
    expect(sameRepo('https://github.com/ada/site', 'ada/site')).toBe(true);
    expect(sameRepo('https://github.com/ada/site-old.git', 'ada/site')).toBe(false);
  });

  function git(remote: string, branch: string) {
    const ran: string[][] = [];
    const run: Git = async (args) => {
      ran.push(args);
      if (args[0] === 'remote') {
        return remote;
      }
      return branch;
    };
    return { ran, run };
  }

  it('uses this folder when it is the repo on the session branch', async () => {
    const { ran, run } = git('git@github.com:ada/site.git', 'main');

    expect(await checkoutOf({ cwd: '/w/site', repo: 'ada/site', ref: 'main', git: run, has: () => false })).toBe('/w/site');
    expect(ran.some((args) => args[0] === 'clone')).toBe(false);
  });

  it('clones the branch into a folder named after the repo otherwise', async () => {
    const { ran, run } = git('', '');

    expect(await checkoutOf({ cwd: '/w', repo: 'ada/site', ref: 'dev', git: run, has: () => false })).toBe(resolve('/w', 'site'));
    expect(ran.at(-1)).toEqual(['clone', '--depth', '1', '--branch', 'dev', 'https://github.com/ada/site.git', resolve('/w', 'site')]);
  });

  it('clones the default branch when the session has none', async () => {
    const { ran, run } = git('', '');

    await checkoutOf({ cwd: '/w', repo: 'ada/site', ref: 'HEAD', git: run, has: () => false });

    expect(ran.at(-1)).toEqual(['clone', '--depth', '1', 'https://github.com/ada/site.git', resolve('/w', 'site')]);
  });
});

function memoryDisk(files: Record<string, string> = {}): Disk & { files: Record<string, string> } {
  return {
    files,
    read: async (path) => files[path] ?? null,
    write: async (path, content) => void (files[path] = content)
  };
}

describe('the file sync', () => {
  it('writes a room file to disk and does not send it back when the watcher sees it', async () => {
    const disk = memoryDisk();
    const sent: string[] = [];
    const sync = fileSync({ disk, send: (path) => sent.push(path) });

    await sync.took('src/App.jsx', '<h1>cloud</h1>');
    await sync.changed('src/App.jsx');

    expect(disk.files['src/App.jsx']).toBe('<h1>cloud</h1>');
    expect(sent).toEqual([]);
  });

  it('sends a local edit once, with its content', async () => {
    const disk = memoryDisk({ 'src/App.jsx': '<h1>agent</h1>' });
    const sent: [string, string][] = [];
    const sync = fileSync({ disk, send: (path, content) => sent.push([path, content]) });

    await sync.changed('src/App.jsx');
    await sync.changed('src/App.jsx');

    expect(sent).toEqual([['src/App.jsx', '<h1>agent</h1>']]);
  });

  it('never sends dependencies, git data or build output', async () => {
    expect(['node_modules/x/i.js', '.git/HEAD', 'dist/a.js', '.next/x', '.svelte-kit/y', 'package-lock.json'].some(synced)).toBe(false);
    expect(synced('src/App.jsx')).toBe(true);
  });

  it('refuses a room path that leaves the checkout', () => {
    expect(insideOf('/w/site', '../etc/passwd')).toBeNull();
    expect(insideOf('/w/site', '/etc/passwd')).toBeNull();
    expect(insideOf('/w/site', 'src/App.jsx')).toBe(resolve('/w/site', 'src/App.jsx'));
  });
});

describe('the cloud session', () => {
  const peer = (userId: string, name: string, selection?: string) => ({ userId, name, role: 'editor', selection });

  it('keeps the selection made last by someone else in the room', () => {
    const session = cloudSession({ repo: 'ada/site', ref: 'main', dir: '/w/site' });

    session.peers({ self: 'me', peers: [peer('me', "ada's computer"), peer('a', 'ada', 'src/App.jsx:3:5'), peer('b', 'bob')] });
    session.peers({ self: 'me', peers: [peer('me', "ada's computer"), peer('a', 'ada', 'src/App.jsx:3:5'), peer('b', 'bob', 'src/Card.jsx:9:2')] });

    expect(session.selection()).toBe('Selected in Feega Cloud by bob: src/Card.jsx line 9, column 2.');
  });

  it('has no selection until someone selects', () => {
    const session = cloudSession({ repo: 'ada/site', ref: 'main', dir: '/w/site' });

    expect(session.selection()).toBeNull();
  });

  it('says it is Cloud, with the repo and who is in the room', () => {
    const session = cloudSession({ repo: 'ada/site', ref: 'main', dir: '/w/site' });
    session.peers({ self: 'me', peers: [peer('me', "ada's computer"), peer('a', 'ada')] });

    expect(session.info()).toEqual({ mode: Mode.Cloud, repo: 'ada/site', ref: 'main', project: '/w/site', people: ["ada's computer", 'ada'], room: '', cloud: '' });
  });
});

describe('a live review', () => {
  it('names the room and the Cloud it lives in', () => {
    const session = cloudSession({ repo: 'ada/site', ref: 'main', dir: '/w/site', cloud: 'https://cloud.feega.app' });
    session.named('abc123');

    expect(session.info()).toMatchObject({ room: 'abc123', cloud: 'https://cloud.feega.app' });
  });

  it('sends every file changed here when a page asks', async () => {
    const disk = memoryDisk({ 'src/App.jsx': '<h1>agent</h1>', 'src/new.css': 'a{}' });
    const sent: string[] = [];
    const sync = fileSync({ disk, send: (path) => sent.push(path) });

    await sync.resend(['src/App.jsx', 'src/new.css', 'node_modules/x.js']);

    expect(sent).toEqual(['src/App.jsx', 'src/new.css']);
  });

  it('reads the changed and new files from git status', () => {
    expect(changedPaths(' M src/App.jsx\n?? src/new.css\nR  a.js -> b.js\n D gone.js\n')).toEqual(['src/App.jsx', 'src/new.css', 'b.js']);
  });
});
