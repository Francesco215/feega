import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { SHARE_LIVE, Stage, bootstrapScript, hostEnv, failureOf, hostScript, stageOf, wakeProbe } from './bootstrap';

describe('readiness', () => {
  it('means the host is live on the relay: the bootstrap waits for the share-live line, not for the editor port', () => {
    const script = bootstrapScript({ repo: 'acme/shop', sha: 'abc123', hostPackage: 'feega@0.5.9' });

    expect(script).toContain(`grep -q '${SHARE_LIVE}'`);
    expect(script.indexOf(`grep -q '${SHARE_LIVE}'`)).toBeLessThan(script.indexOf(`echo ${Stage.Ready}`));
    expect(script).not.toContain('curl -sf http://127.0.0.1');
  });

  it('is probed after a wake from the same line in the fresh host log', () => {
    expect(wakeProbe()).toContain(`grep -q '${SHARE_LIVE}'`);
    expect(wakeProbe()).toContain('echo ready');
  });
});

describe('the bootstrap script', () => {
  const script = bootstrapScript({ repo: 'acme/shop', sha: 'abc123', hostPackage: 'feega@0.5.9' });

  it('fetches the tarball of the resolved commit through the brokered GitHub host, with no token in it', () => {
    expect(script).toContain('https://api.github.com/repos/acme/shop/tarball/abc123');
    expect(script).not.toMatch(/Bearer|ghs_|token/i);
  });

  it('inits git with a remote and no credentials, and enables corepack because yarn is not in the image', () => {
    expect(script).toContain('git remote add origin https://github.com/acme/shop.git');
    expect(script).toContain('corepack enable');
  });

  it('marks the stages in the stage file so the status poll can read them', () => {
    expect(script.indexOf(Stage.Installing)).toBeLessThan(script.indexOf(Stage.Starting));
    expect(script).toContain(Stage.Starting);
  });

  it('writes the failure and the last feega line to the stage file when the share never goes live', () => {
    expect(script).toContain('failed:share:');
    expect(script).toContain("grep 'feega:'");
    expect(script.indexOf('failed:share:')).toBeGreaterThan(script.indexOf(`grep -q '${SHARE_LIVE}'`));
    expect(script.indexOf('failed:share:')).toBeLessThan(script.indexOf(`echo ${Stage.Ready}`));
  });

  it('is valid bash, because the image runs sh as dash and an ERR trap kills the script there at once', () => {
    expect(() => execFileSync('bash', ['-n', '-c', script])).not.toThrow();
    expect(() => execFileSync('bash', ['-n', '-c', hostScript()])).not.toThrow();
  });

  it('refuses a repo or sha that is not plain, since both end up in a shell', () => {
    expect(() => bootstrapScript({ repo: 'acme/shop; rm -rf /', sha: 'abc', hostPackage: 'feega@1' })).toThrow();
    expect(() => bootstrapScript({ repo: 'acme/shop', sha: 'abc; ls', hostPackage: 'feega@1' })).toThrow();
    expect(() => bootstrapScript({ repo: 'acme/shop', sha: 'abc', hostPackage: 'feega@1 && x' })).toThrow();
  });
});

describe('the host script', () => {
  it('starts the host only when it is not already running, so a resume can run it again', () => {
    const text = hostScript();

    expect(text).toContain('kill -0');
    expect(text).toContain('nohup node');
    expect(text).toContain('--no-open');
  });

  it('keeps the pinned host: the host never updates itself in the sandbox', () => {
    expect(hostScript()).toContain('FEEGA_NO_UPDATE=1');
  });
});

describe('the host environment', () => {
  it('carries the share session, the host token and nothing of ours', () => {
    const env = hostEnv({ sid: 'abc123', hostToken: 'tok', url: 'https://oh.feega.app/s/abc123', expiresAt: '2026-12-05T10:00:00Z' });

    expect(env).toEqual({ FEEGA_SHARE_SID: 'abc123', FEEGA_SHARE_HOST_TOKEN: 'tok', FEEGA_SHARE_URL: 'https://oh.feega.app/s/abc123', FEEGA_SHARE_EXPIRES_AT: '2026-12-05T10:00:00Z' });
  });
});

describe('the stage file', () => {
  it('reads a failure with its stage and the reason', () => {
    expect(stageOf('failed:share:feega: share failed: nope\n')).toBe(Stage.Failed);
    expect(failureOf('failed:share:feega: share failed: nope\n')).toEqual({ stage: 'share', reason: 'feega: share failed: nope' });
    expect(failureOf('failed')).toEqual({ stage: 'bootstrap', reason: '' });
    expect(failureOf('ready')).toBeNull();
  });

  it('is read as a stage, and anything else is unknown', () => {
    expect(stageOf('ready\n')).toBe(Stage.Ready);
    expect(stageOf(' installing ')).toBe(Stage.Installing);
    expect(stageOf('')).toBeNull();
    expect(stageOf('weird')).toBeNull();
  });
});
